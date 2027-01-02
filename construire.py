"""Assemble source/ en une seule page : index.html (et version.json, lu par le jeu pour proposer la mise à jour)."""
import re, base64, time, json, pathlib
R = pathlib.Path(__file__).resolve().parent
import sys; sys.dont_write_bytecode = True; sys.path.insert(0, str(R)); import langue  # version espagnole, voir langue.py
S = R / 'source'
rd = lambda f: (S / f).read_text(encoding='utf-8')
v = time.strftime('%Y%m%d%H%M', time.gmtime())
modules = ['moteur', 'decor', 'ami', 'gant', 'mains', 'son', 'net', '_voix', 'menu', 'verdict', 'finale', 'jeu']
s = ''.join((rd(f + '.js') if f != 'decor' else rd('decor.js').replace('/*@ENV@*/', rd('_env.js'))) + '\n' for f in modules)
s = re.sub(r"^if \(typeof module !== 'undefined'\).*$", '', s, flags=re.M)
s = s.replace("'@V@'", "'" + v + "'")
def police(nom, fichier, poids):
    b = base64.b64encode((S / 'polices' / fichier).read_bytes()).decode()
    return "@font-face{font-family:'%s';font-weight:%s;font-display:block;src:url(data:font/woff2;base64,%s) format('woff2')}" % (nom, poids, b)
fonts = police('Abril Fatface', 'abril-fatface-latin-400-normal.woff2', '400') + '\n' + police('Jost', 'jost-latin-wght-normal.woff2', '100 900')
o = rd('index.html').replace('/*@FONTS@*/', fonts).replace('/*@INTERFACE@*/', rd('interface.css')).replace('/*@SRC@*/', s)
o = langue.traduire(o, R / 'langue.json')
(R / 'index.html').write_text(o, encoding='utf-8')
(R / 'version.json').write_text(json.dumps({'v': int(v)}) + '\n')
print(len(o) // 1024, 'Ko, version', v)
