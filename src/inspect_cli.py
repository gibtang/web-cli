import ast, json, re, sys

class Invalid(Exception): pass

def inspect(source):
    if len(source.encode()) > 1_000_000: raise Invalid('source exceeds 1 MiB')
    try: tree=ast.parse(source)
    except (SyntaxError, ValueError) as exc: raise Invalid('invalid Python syntax') from exc
    found=[]
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr in {'add_subparsers','add_mutually_exclusive_group','parse_known_args','parse_intermixed_args'}: raise Invalid('subcommands and advanced parser constructs are not supported')
        if not isinstance(node, ast.Call): continue
        f=node.func
        if isinstance(f, ast.Attribute) and f.attr == 'add_argument':
            found.append(node)
    if not found: raise Invalid('no argparse add_argument declarations found')
    options=[]
    for call in found:
        if not isinstance(call.func.value, ast.Name) or call.func.value.id not in {'parser','arg_parser','p'}: raise Invalid('unsupported argparse parser expression')
        if not call.args or any(not isinstance(a, ast.Constant) or not isinstance(a.value,str) for a in call.args): raise Invalid('option names must be string literals')
        flags=[a.value for a in call.args]
        if any(not re.fullmatch(r'-{1,2}[A-Za-z][A-Za-z0-9_-]*',x) for x in flags): raise Invalid('positional or invalid option name')
        kw={k.arg:k.value for k in call.keywords if k.arg}
        if len(kw)!=len(call.keywords): raise Invalid('expanded or duplicate keywords are not supported')
        allowed={'dest','type','action','required','default','help','choices','metavar','nargs'}
        if set(kw)-allowed: raise Invalid('unsupported argparse option keyword')
        if 'choices' in kw or 'metavar' in kw: raise Invalid('choices and metavar are not supported')
        if 'nargs' in kw: raise Invalid('nargs is not supported; repeated options use action=append')
        action=kw.get('action'); typ=kw.get('type'); dest=kw.get('dest')
        def constant(x,default=None):
            if x is None:return default
            if not isinstance(x,ast.Constant): raise Invalid('option settings must be literal values')
            return x.value
        if action is not None:
            act=constant(action)
            if act not in ('store','store_true','store_false','append'): raise Invalid('unsupported argparse action')
            repeated=act=='append'
            if act in ('store_true','store_false'):
                if typ is not None: raise Invalid('boolean options cannot specify type')
                kind='bool'
                default_val=constant(kw.get('default'), act=='store_false')
                if not isinstance(default_val,bool): raise Invalid('boolean default must be boolean')
            else:
                if typ is None: kind='str'
                elif isinstance(typ,ast.Name) and typ.id in ('str','int','float'): kind=typ.id
                elif isinstance(typ,ast.Attribute) and typ.attr in ('str','int','float'): kind=typ.attr
                else: raise Invalid('only scalar str, int, and float types are supported')
                default_val=constant(kw.get('default'))
        else:
            if typ is None: kind='str'
            elif isinstance(typ,ast.Name) and typ.id in ('str','int','float'): kind=typ.id
            elif isinstance(typ,ast.Attribute) and typ.attr in ('str','int','float'): kind=typ.attr
            else: raise Invalid('only scalar str, int, and float types are supported')
            repeated=False; default_val=constant(kw.get('default'))
        if dest is None:
            dest_val=next((x.lstrip('-').replace('-','_') for x in flags if x.startswith('--')), flags[-1].lstrip('-').replace('-','_'))
        else:
            dest_val=constant(dest)
            if not isinstance(dest_val,str): raise Invalid('dest must be a string literal')
        if not dest_val.isidentifier() or dest_val.startswith('_'): raise Invalid('invalid option destination')
        required=constant(kw.get('required'),False)
        if not isinstance(required,bool): raise Invalid('required must be boolean')
        if kind=='bool' and required: raise Invalid('boolean options cannot be required')
        if kind=='str' and default_val is not None and not isinstance(default_val,str): raise Invalid('string defaults must be strings')
        if kind=='int' and default_val is not None and (not isinstance(default_val,int) or isinstance(default_val,bool)): raise Invalid('integer defaults must be integers')
        if kind=='float' and default_val is not None and not isinstance(default_val,(int,float)): raise Invalid('float defaults must be numbers')
        if repeated and default_val is not None: raise Invalid('repeated options cannot have a default')
        options.append({'dest':dest_val,'flags':flags,'type':kind,'repeated':repeated,'action':constant(action),'required':required,'default':default_val})
    if len({o['dest'] for o in options})!=len(options): raise Invalid('duplicate option destination')
    if len({flag for o in options for flag in o['flags']})!=sum(len(o['flags']) for o in options): raise Invalid('duplicate option flag')
    return options

if __name__=='__main__':
    try: print(json.dumps({'options':inspect(sys.stdin.read())},separators=(',',':')))
    except Invalid as exc: print(json.dumps({'error':str(exc)})); sys.exit(2)
