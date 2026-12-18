#!/usr/bin/env python3
"""Create and build native BB10 applications from the sources in this repository."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile

from bb10kit.bar import verify
from bb10kit import workspace

ROOT = Path(__file__).resolve().parent
DEFAULT_IMAGE = (ROOT/'toolchains/image.txt').read_text().strip()


def command(args, cwd=ROOT):
    print('+', ' '.join(map(str,args)), flush=True)
    subprocess.run(list(map(str,args)),cwd=cwd,check=True)


def app_path(name):
    if not re.fullmatch(r'[A-Za-z][A-Za-z0-9_]{0,47}', name):
        raise ValueError('App name must be an identifier (e.g. MyApp)')
    path = ROOT/'apps'/name
    if path.is_symlink() or not (path/'bb10.json').is_file():
        raise ValueError('No buildable app: '+name+'; use list or create')
    return path


def config(path):
    data = json.loads((path/'bb10.json').read_text())
    for field in ['build_script','output']:
        candidate = path/data[field]
        if not candidate.resolve().is_relative_to(path.resolve()):
            raise ValueError('App config escapes app directory: '+field)
    return data


def build(args):
    project = app_path(args.app)
    settings = config(project)
    checks = workspace.preflight(project, settings)
    print(json.dumps(checks, ensure_ascii=False), flush=True)
    output = project/settings['output']
    before = output.stat() if output.exists() else None
    jobs = args.jobs or min(os.cpu_count() or 1,3)
    if jobs < 1: raise ValueError('--jobs must be positive')
    if args.native:
        if not shutil.which('bb10-c++'):
            raise ValueError('--native requires the BB10 SDK toolchain on PATH')
        env = dict(os.environ, BB10_BUILD_JOBS=str(jobs))
        subprocess.run(['bash', settings['build_script']],cwd=project,env=env,check=True)
    else:
        if not shutil.which('docker'):
            raise ValueError('Install Docker, or run --native inside the pinned SDK image')
        # Keep host/container paths identical so switching between --native
        # and Docker does not invalidate CMake's source-directory cache.
        run = ['docker','run','--rm','--mount',f'type=bind,source={ROOT},target={ROOT}',
               '--workdir',str(project),'--env',f'BB10_BUILD_JOBS={jobs}']
        if hasattr(os,'getuid'):
            run += ['--user',f'{os.getuid()}:{os.getgid()}']
        run += [args.image,'bash',settings['build_script']]
        command(run)
    after = output.stat()
    if (before and (before.st_ino, before.st_ctime_ns) == (after.st_ino, after.st_ctime_ns)) or output.is_symlink():
        raise ValueError('Build did not produce a fresh BAR')
    if workspace.fingerprint(project) != checks['app_sources_sha256']:
        raise ValueError('App sources changed during build. Recheck and rebuild.')
    report = workspace.check_bar(project, output)
    report.update(checks, source=str(project.relative_to(ROOT)), sdk='native' if args.native else args.image)
    archived = workspace.archive(ROOT, output, report)
    print('Archived:', archived)
    output = archived
    destination = ROOT/'dist'/output.name
    destination.parent.mkdir(exist_ok=True)
    # Do not copy owner/timestamps from Docker-generated files. An atomic
    # replacement also works when a previous build was run as another uid.
    with tempfile.NamedTemporaryFile(dir=destination.parent,prefix='.bar-',delete=False) as temporary:
        temporary_path=Path(temporary.name)
        try:
            with output.open('rb') as source: shutil.copyfileobj(source,temporary)
        except BaseException:
            temporary_path.unlink(missing_ok=True)
            raise
    try:
        temporary_path.chmod(0o644)
        temporary_path.replace(destination)
    finally:
        temporary_path.unlink(missing_ok=True)
    print(json.dumps(report,ensure_ascii=False))
    print('BAR:',destination)


def create(args):
    if not re.fullmatch(r'[A-Za-z][A-Za-z0-9_]{0,47}',args.app):
        raise ValueError('App name must start with a letter and contain only letters, digits, underscores')
    if not re.fullmatch(r'[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*){2,}',args.package_id):
        raise ValueError('--id must be a reverse DNS identifier, e.g. com.example.MyApp')
    if not args.author.strip() or any(ord(c)<32 for c in args.author+args.name):
        raise ValueError('Name/author cannot be empty or contain control characters')
    workspace.unique(ROOT, args.app, args.package_id)
    target = ROOT/'apps'/args.app
    if target.exists(): raise ValueError('Refusing to overwrite '+str(target))
    shutil.copytree(ROOT/'templates/cascades',target)
    tokens = {'@APP@':args.app,'@ID@':args.package_id,'@NAME_JSON@':json.dumps(args.name or args.app,ensure_ascii=True)}
    for p in target.rglob('*'):
        if not p.is_file() or p.suffix == '.png': continue
        text=p.read_text()
        for key,value in tokens.items(): text=text.replace(key,value)
        p.write_text(text)
    ns='http://www.qnx.com/schemas/application/1.0'
    ET.register_namespace('',ns)
    descriptor=target/'bar-descriptor.xml'
    tree=ET.parse(descriptor)
    tree.find('{'+ns+'}author').text=args.author
    tree.find('{'+ns+'}name').text=args.name or args.app
    tree.write(descriptor,encoding='utf-8',xml_declaration=True)
    print('Created:',target)
    print(f'Next: python3 bb10.py build {args.app}')


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest='action',required=True)
    sub.add_parser('list',help='List buildable applications')
    sub.add_parser('doctor',help='Inspect host requirements')
    p=sub.add_parser('create',help='Create a Cascades C++/QML application')
    p.add_argument('app'); p.add_argument('--id',dest='package_id',required=True)
    p.add_argument('--name',default=''); p.add_argument('--author',default='BB10 Developer')
    p=sub.add_parser('build',help='Build, validate and export an unsigned ARM BAR')
    p.add_argument('app'); p.add_argument('--native',action='store_true')
    p.add_argument('--image',default=DEFAULT_IMAGE); p.add_argument('--jobs',type=int)
    p=sub.add_parser('verify',help='Verify an existing BAR without the SDK'); p.add_argument('bar',type=Path)
    p=sub.add_parser('build-zalo-ui',help='Patch the modern UI onto the supported original Zalo1.5.bar, retaining its native engine')
    p.add_argument('original',type=Path)
    p.add_argument('--output',type=Path)
    p.add_argument('--build-id',type=int,default=12)
    p=sub.add_parser('test',help='Run toolkit and application tests')
    p.add_argument('app',nargs='?')
    p=sub.add_parser('find',help='Search sources and BAR/APK inventory by any words or SHA-256')
    p.add_argument('terms',nargs='*')
    p.add_argument('--kind', choices=['source','original','legacy','build','export','release'])
    p.add_argument('--json',action='store_true')
    p=sub.add_parser('locate',help='Search filenames and literal text in a single app and its companions')
    p.add_argument('app')
    p.add_argument('term')
    p=sub.add_parser('archive-apk',help='Record the original and rebuilt APK together')
    p.add_argument('app')
    p.add_argument('original',type=Path)
    p.add_argument('result',type=Path)
    p=sub.add_parser('import-original',help='Archive an APK/BAR without modifying it')
    p.add_argument('app')
    p.add_argument('file',type=Path)
    p=sub.add_parser('check',help='Validate a project, optionally match a BAR to current sources')
    p.add_argument('app')
    p.add_argument('--bar',type=Path)
    args=parser.parse_args(argv)
    try:
        if args.action=='list':
            for p in sorted((ROOT/'apps').glob('*/bb10.json')): print(p.parent.name)
        elif args.action=='find':
            matches = [row for row in workspace.catalog(ROOT,args.kind)
                       if all(t.casefold() in ' '.join(map(str,row.values())).casefold() for t in args.terms)]
            if args.json:
                print(json.dumps(matches,ensure_ascii=False,indent=2))
            else:
                for row in matches:
                    print(' | '.join(str(row[k]) for k in ('kind','path','name','package','version','companions','sha256','warning') if k in row))
            if not matches:
                return 1
        elif args.action=='locate':
            found = False
            for match in workspace.locate(app_path(args.app),args.term):
                print(match)
                found = True
            if not found:
                return 1
        elif args.action=='archive-apk':
            print(workspace.archive_apk(ROOT,args.app,args.original,args.result))
        elif args.action=='import-original':
            print(workspace.store_original(ROOT,args.app,args.file))
        elif args.action=='check':
            project=app_path(args.app)
            result=workspace.preflight(project,config(project))
            if args.bar:
                result.update(workspace.check_bar(project,args.bar))
            print(json.dumps(result,ensure_ascii=False))
        elif args.action=='doctor':
            print('Python:',sys.version.split()[0]); print('Pinned image:',DEFAULT_IMAGE)
            if shutil.which('bb10-c++'): print('Native SDK: available')
            if shutil.which('docker'):
                command(['docker','info','--format','Docker server: {{.ServerVersion}}; storage: {{.Driver}}'])
            elif not shutil.which('bb10-c++'): raise ValueError('Docker is unavailable and no native SDK is active')
            print('Node (Zalo QML function tests):',shutil.which('node') or 'not installed')
        elif args.action=='create': create(args)
        elif args.action=='build': build(args)
        elif args.action=='verify': print(json.dumps(verify(args.bar),ensure_ascii=False))
        elif args.action=='build-zalo-ui':
            from bb10kit.zalo_ui import build as build_zalo_ui
            output=args.output or ROOT/f'dist/Zalo10-1.5.0.{args.build_id}-ui-only-original-engine-unsigned.bar'
            build_zalo_ui(args.original,output,args.build_id)
        elif args.action=='test':
            if args.app:
                project=app_path(args.app)
            for var, directory in [('CPATH','include'),('LIBRARY_PATH','lib')]:
                tools = ROOT/'.tools'/directory
                if tools.is_dir():
                    os.environ[var] = os.pathsep.join(filter(None,[str(tools),os.getenv(var)]))
            command([sys.executable,'-m','unittest','discover','-s','tests','-v'])
            if args.app:
                for test in config(project).get('tests',[]):
                    if not shutil.which(test[0]): raise ValueError('Test dependency missing: '+test[0])
                    command(test,cwd=project)
    except (ValueError,ET.ParseError,OSError,subprocess.CalledProcessError,KeyError,zipfile.BadZipFile) as error:
        print('Error:',error,file=sys.stderr); return 1
    return 0


if __name__=='__main__':
    sys.exit(main())
