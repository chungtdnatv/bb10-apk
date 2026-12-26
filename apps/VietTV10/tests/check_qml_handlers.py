import os, re, sys
from pathlib import Path

# QML mistakes that stop the whole UI from loading on the device. Both are checked here, before a build:
#   * "cannot assign multiple values to a singular property": a non-visual element (Connections,
#     SystemDialog, LayoutUpdateHandler, a Sheet, ...) written directly under a Page or Container. A Page's
#     content and a Container's controls take one control, so such an element belongs in attachedObjects: [ ... ].
#   * "cannot assign to non-existent property 'on...'": a handler on the root object for a signal it does not
#     have ("onLayoutFrameChanged" belongs to LayoutUpdateHandler, which is attached to a control), or a handler
#     in "Connections { target: ... }" whose object never emits that signal.
# Control signals (onSelectedIndexChanged, onTextChanged, ...) come from the SDK's QML wrappers, not the app
# headers, so they are only judged when the target's type is known.
ROOT = Path(os.getcwd()).resolve()
ASSETS = ROOT / 'assets'
INC = Path(os.environ.get('QNX_TARGET', '/opt/bbndk/target_10_3_1_995/qnx6')) / 'usr/include/bb'
NON_VISUAL = {'Connections', 'ComponentDefinition', 'LayoutUpdateHandler', 'SystemDialog', 'SystemToast',
              'SystemPrompt', 'SystemListDialog', 'SystemProgressDialog', 'Sheet', 'AboutSheet'}
TOKEN = re.compile(r'"(?:\\.|[^"\\\n])*"|\'(?:\\.|[^\'\\\n])*\'|//[^\n]*|/\*[\s\S]*?\*/|[{}\[\]]')


def elements(body):
    """(type, line, holder) for every QML element. holder is the property whose [ ... ] list contains the
    element (e.g. 'attachedObjects'), or '' when the element is a plain child of another element."""
    stack, found = [], []
    for token in TOKEN.finditer(body):
        text = token.group(0)
        if text in '}]':
            if stack:
                stack.pop()
            continue
        if text not in '{[':
            continue                                     # string or comment
        word = re.search(r'(\w+)\s*:?\s*$', body[max(0, token.start() - 120):token.start()])
        word = word.group(1) if word else ''
        if text == '{' and word[:1].isupper() and stack:      # the file's root element is not a child
            holder = stack[-1][1] if stack and stack[-1][0] == '[' else ''
            found.append((word, body.count('\n', 0, token.start()) + 1, holder))
        stack.append((text, word))
    return found


def declared_signals(text):
    """void name( ... ) inside a Q_SIGNALS:/signals: block, plus every NOTIFY name (the app's Q_PROPERTY signals)."""
    names, in_block = set(), False
    for line in text.split('\n'):
        if re.match(r'\s*(Q_SIGNALS|signals)\s*:', line):
            in_block = True
            continue
        if in_block and (re.match(r'\s*(public|private|protected|Q_SLOTS|Q_SIGNALS|signals):?\s*$', line)
                         or re.match(r'\s*(public|private|protected)\s', line)):
            in_block = False
            continue
        match = re.match(r'\s*(?:Q_SIGNAL\s+)?void\s+(\w+)\s*\(', line)
        if in_block and match:
            names.add(match.group(1))
    return names | set(re.findall(r'NOTIFY\s+(\w+)', text))


problems, checked = [], 0
for qml in sorted(ASSETS.glob('*.qml')):
    body = qml.read_text(encoding='utf-8')
    for kind, line, holder in elements(body):
        if kind in NON_VISUAL and holder != 'attachedObjects':
            problems.append('%s:%d: %s is not inside attachedObjects: [ ... ] (a bare %s under a Page/Container '
                            'is assigned to its single content/controls slot: "cannot assign multiple values to '
                            'a singular property")' % (qml.name, line, kind, kind))

if not INC.is_dir():
    print('SKIP signal checks: BB10 SDK headers not available', file=sys.stderr)
else:
    # The app's own objects, and the signals they emit.
    app = set()
    for header in (ROOT / 'src').glob('*.hpp'):
        text = header.read_text(encoding='utf-8', errors='replace')
        app |= declared_signals(text)
        app |= {name.lower() for name in re.findall(r'class\s+(\w+)\s*:\s*public\s+\w*QObject', text)}
    app |= {name[:-len('controller')] for name in app if name.endswith('controller')}   # TvController -> tv
    # Types the SDK provides: their signals are legal in QML whether or not these headers show them.
    sdk = {path.stem.lower() for path in INC.rglob('*.h')}
    for qml in sorted(ASSETS.glob('*.qml')):
        body = re.sub(r'//[^\n]*', '', qml.read_text(encoding='utf-8'))
        ids = {}
        for on_id in re.finditer(r'\bid\s*:\s*(\w+)', body):
            start = body.rfind('{', 0, on_id.start())
            type_match = re.search(r'(\b[A-Z]\w*)\s*\{\s*[^{}]*$', body[:start])
            if type_match:
                ids[on_id.group(1)] = type_match.group(1).lower()
        for block in re.finditer(r'target\s*:?\s*=?\s*(\w+)\s*;?[\s\S]{0,400}?\n\s*\}', body):
            target = block.group(1)
            for handler in re.findall(r'\b(on[A-Z]\w*?Changed)\s*:', block.group(0)):
                checked += 1
                signal = handler[2:3].lower() + handler[3:]
                if target in ids and ids[target] in sdk:
                    continue                             # a control's own signal
                if target in app and signal in app:
                    continue                             # a signal the app declares
                problems.append('%s: %s bound to target %s' % (qml.name, handler, target))
        # A QML property implicitly declares its own change signal.
        root_signals = {name + 'Changed' for name in re.findall(
            r'^ {0,7}property\s+\w+\s+(\w+)', body, re.M)}
        for handler in set(re.findall(r'^ {0,7}(on[A-Z]\w*?Changed)\s*:', body, re.M)):
            checked += 1
            if handler[2:3].lower() + handler[3:] not in (app | root_signals):
                problems.append('%s: %s on the root object, no such signal' % (qml.name, handler))

for line in problems:
    print(line, file=sys.stderr)
print('%d handler(s) checked, %d problem(s)' % (checked, len(problems)))
sys.exit(1 if problems else 0)
