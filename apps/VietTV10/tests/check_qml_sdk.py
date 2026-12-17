#!/usr/bin/env python3
"""Reject QML types, enums and control properties that do not exist in the BB10 SDK.

A QML load failure makes the app close at launch ("cannot assign to non-existent
property ..."), and syntax checks do not catch it. Runs only where the SDK is installed
(the Docker build image)."""
import os
import re
import sys
from pathlib import Path

INC = Path(os.environ.get('QNX_TARGET', '/opt/bbndk/target_10_3_1_995/qnx6')) / 'usr/include/bb'
if not INC.is_dir():
    print('SKIP: BB10 SDK headers not available'); sys.exit(0)
ROOT = Path(__file__).resolve().parents[1]
SUBS = ('cascades', 'multimedia', 'system', 'platform')
headers = {}
for sub in SUBS:
    for path in (INC / sub).rglob('*'):
        if path.is_file(): headers.setdefault(path.name, []).append(path)

def text(name):
    out = ''
    for path in headers.get(name, []):
        body = path.read_text(errors='ignore'); out += body
        for inc in re.findall(r'#include\s+"([^"]+)"', body):
            if (path.parent / inc).is_file(): out += (path.parent / inc).read_text(errors='ignore')
    return out

# Every class in the SDK headers: its base classes and the Q_PROPERTY names it declares.
# A control has its own properties plus everything inherited (Label has no "background",
# Container does, and Container's base classes add more), so the whole chain is checked.
PARENTS, OWN = {}, {}
CLASS = re.compile(r'\bclass\s+(?:\w+_EXPORT\s+)?(\w+)\s*(?::\s*([^{;]*))?\{')
PROP = re.compile(r'Q_PROPERTY\([^;]*?\b(\w+)\s+(?:READ|WRITE|RESET|NOTIFY|CONSTANT|REVISION|FINAL|DESIGNABLE|SCRIPTABLE|STORED|USER)\b')
for sub in SUBS:
    for path in (INC / sub).rglob('*'):
        if not path.is_file(): continue
        body = path.read_text(errors='ignore')
        events = sorted([(m.start(), 'class', m) for m in CLASS.finditer(body)] +
                        [(m.start(), 'prop', m) for m in PROP.finditer(body)], key=lambda e: e[0])
        current = None
        for _, kind, m in events:
            if kind == 'class':
                current = m.group(1)
                PARENTS.setdefault(current, set()).update(
                    b.strip().split()[-1].split('::')[-1] for b in (m.group(2) or '').split(',') if b.strip())
            elif current:
                OWN.setdefault(current, set()).add(m.group(1))

def inherited(name, seen=frozenset()):
    """Every property a class has: its own, its EXACT entries and those of its base classes."""
    names = set(OWN.get(name, ())) | EXACT.get(name, set())
    for base in PARENTS.get(name, ()):
        if base not in seen:
            names |= inherited(base, seen | {name})
    return names

# QML engine types a Cascades document may use. Qt4 has no Repeater that works inside a
# Container: "Repeater is not a type" closed the app at launch, so anything else is rejected.
QML_BUILTIN = {'ComponentDefinition', 'Connections', 'ListItemComponent', 'Qt', 'Math', 'ChannelData'}
# Enum holders whose names differ from their SDK header file
ENUM_OK = {('ScreenIdleMode', 'KeepAwake'), ('ScreenIdleMode', 'Normal'),
           ('WindowProperty', 'Size'), ('WindowProperty', 'Position'), ('WindowProperty', 'Visible')}
# Temporary names: the holder is the imported JS module (About.AUTHOR, GuideLogic.groupName).
JS_HOLDERS = set()
for _qml in sorted((ROOT / 'assets').glob('*.qml')):
    _body = _qml.read_text(encoding='utf-8')
    JS_HOLDERS |= set(re.findall(r'^import\s+"[^"]+"\s+as\s+([A-Z]\w*)', _body, re.M))
local = {p.stem for p in (ROOT / 'assets').glob('*.qml')}

# ---- what the C++ property tables cannot tell us ----
# Some properties are not Q_PROPERTY in the headers (Cascades exposes them through other
# names or builders). These are the extra names we accept per class.
EXACT = {
    'Sheet': {'title', 'onOpened', 'onClosed', 'onOpenedChanged', 'onCreated'},
    'Dropdown': {'onSelectedIndexChanged', 'onSelectedOptionChanged'},
    'DropDown': {'selectedIndex', 'onSelectedIndexChanged', 'selectedOption', 'onSelectedOptionChanged'},
    'TextField': {'hintText', 'input', 'onSubmitted', 'onTextChanged'},
    'ListView': {'dataModel', 'layout', 'listItemComponents', 'contextActions',
                 'onTriggered', 'onCreationCompleted', 'onSelectionChanged'},
    'Button': {'onClicked'},
    'Header': {'title', 'onClicked'},
}
# Types from Qt Quick / Qt 5 that a Cascades (Qt 4) document must not name.
BLOCKED_TYPES = {'Repeater', 'Loader', 'Text', 'Rectangle', 'Item', 'Column', 'Row', 'Grid',
                 'MouseArea'}
# Cascades QML provides these declaratively on every control.
GLOBAL = {'id', 'visible', 'opacity', 'objectName', 'enabled', 'layoutProperties',
          'gestureHandlers', 'attachedObjects', 'preferredWidth', 'preferredHeight',
          'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'leftMargin', 'topMargin',
          'rightMargin', 'bottomMargin', 'leftPadding', 'topPadding', 'rightPadding',
          'bottomPadding', 'horizontalAlignment', 'verticalAlignment'}
errors = []

for qml in sorted((ROOT / 'assets').glob('*.qml')):
    raw = qml.read_text(encoding='utf-8')
    # Types are read before comments and strings are stripped: on one line a "//" in a string
    # (asset:///brand-mark.png) used to comment out every control that followed it.
    types = set(re.findall(r'(?<![\w.])([A-Z]\w+)\s*\{', raw))
    raw = re.sub(r'//[^\n]*', '', raw)          # comments out
    body = re.sub(r'"(?:\\.|[^"\\])*"', '""', raw)   # strings blanked
    imports = set(re.findall(r'^import\s+(bb[\w.]*)', body, re.M))
    for name in types:
        if name in BLOCKED_TYPES:
            errors.append(f'{qml.name}: {name} is not a type in Cascades QML (use a Control or a Label bound from JS)')
        elif name not in headers and name not in QML_BUILTIN and name not in local:
            errors.append(f'{qml.name}: unknown type {name}')
        elif name in headers and name not in QML_BUILTIN and name not in local:
            modules = {'.'.join(('bb',) + p.parent.relative_to(INC).parts) for p in headers[name]}
            if not modules & imports:
                errors.append(f'{qml.name}: type {name} needs import {sorted(modules)[0]}')
    for holder, member in set(re.findall(r'(?<![\w.])([A-Z]\w+)\.([A-Z]\w+)', body)):
        if holder in QML_BUILTIN or holder in JS_HOLDERS or (holder, member) in ENUM_OK: continue
        if holder not in headers or not re.search(r'\b' + member + r'\b', text(holder)):
            errors.append(f'{qml.name}: unknown enum {holder}.{member}')

    # Every property written inside a Cascades type's braces must exist on that type. Braces are
    # tracked one by one, so one-line blocks (Label { layoutProperties: StackLayoutProperties {...} })
    # and JS blocks (onClicked: { ... }) are handled: a JS block has no type and is not checked.
    events = [(m.start(), 'open', None) for m in re.finditer(r'\{', body)]
    events += [(m.start(), 'close', None) for m in re.finditer(r'\}', body)]
    for m in re.finditer(r'([a-z]\w*)\s*:', body):
        before = body[:m.start()].rstrip(' \t')[-1:]
        if before in ('', '\n', '{', '}', ';', ','):
            events.append((m.start(), 'prop', m.group(1)))
    stack = []
    for pos, kind, name in sorted(events, key=lambda e: e[0]):
        if kind == 'open':
            typed = re.search(r'([A-Za-z_]\w*)\s*$', body[:pos])
            stack.append(typed.group(1) if typed and typed.group(1)[0].isupper() else None)
        elif kind == 'close':
            if stack: stack.pop()
        else:
            owner = stack[-1] if stack else None
            if not owner or owner not in headers or owner in local or owner in QML_BUILTIN:
                continue
            if name in inherited(owner) or name in GLOBAL or name.startswith('on'):
                continue
            errors.append(f'{qml.name}: {owner} has no property {name}')
assert not errors, '\n'.join(errors)
print('PASS: QML types, enums and control properties exist in the BB10 SDK')
