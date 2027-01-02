"""Les langues de Ludaro dans une même page. Original : dépôt ludaro, commun/langue.py. Copies dans les autres dépôts.

Les sources restent en français. À côté de construire.py, un fichier par langue :
  langue.json     espagnol
  langue.en.json  anglais
  langue.eo.json  espéranto
Chacun a la même forme :
  "textes"   : {"texte français": "traduction"}, {0}, {1}… tiennent la place des ${…} dans l'ordre
  "page"     : même forme, seulement pour les textes écrits dans le HTML (un mot qui sert aussi de clé dans le code)
  "extraits" : [["expression française", "expression traduite"]] pour les mots courts qui servent aussi de clé,
               ou [["code autour", "expression française", "expression traduite"]] pour viser un seul endroit
Chaque texte trouvé dans le code devient (LANGUE==="en"?…:LANGUE==="es"?…:…:"français"), et les textes de la page sont
remplacés à l'ouverture. La construction affiche ce qui manque dans chaque langue.

Ajouter une langue : une ligne dans LANGUES, un fichier langue.<code>.json par jeu. Le menu la propose tout seul.

Dans construire.py : page = langue.traduire(page, dossier / 'langue.json')
Page sans dossier source (accueil, babyfoot, flipper) : python3 langue.py index.html langue.json, sans risque si on recommence.
"""
import json, pathlib, re, sys

MOT = re.compile(r'[A-Za-z0-9_$\u00c0-\uffff]+')
AVANT_REGEX = {'return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'await', 'yield', 'instanceof'}
ECHAP = {'n': '\n', 't': '\t', 'r': '\r', 'b': '\b', 'f': '\f', 'v': '\v', '0': '\0', '\n': ''}
# (code, nom de la langue dans sa langue). Le français est la langue des sources.
LANGUES = [('fr', 'Français'), ('en', 'English'), ('es', 'Español'), ('eo', 'Esperanto')]
AUTRES = [c for c, _ in LANGUES if c != 'fr']
MARQUES = ('(LANGUE===', '(EN_ESPAGNOL?')


def choisir(trad, fr):
    """trad : {langue: expression}. Les langues sans traduction retombent sur le français."""
    return '(' + ''.join(f'LANGUE==="{l}"?{trad[l]}:' for l in AUTRES if trad[l] != fr) + fr + ')'


def defaire(s):
    """Rend au code d'une page déjà traduite son seul français."""
    sortie, i = [], 0
    while True:
        trouves = [j for j in (s.find(m, i) for m in MARQUES) if j >= 0]
        if not trouves: return ''.join(sortie) + s[i:]
        j = min(trouves); k, p, attente, francais = j, 0, 0, -1
        while True:
            c = s[k]
            if c in '\'"`': k = Code.saute(s, k); continue
            if c in '([{': p += 1
            elif c in ')]}':
                p -= 1
                if not p: break
            elif p == 1 and s[k:k + 2] in ('?.', '??'): k += 2; continue
            elif p == 1 and c == '?': attente += 1
            elif p == 1 and c == ':':
                attente -= 1
                if not attente:  # la fin d'un « LANGUE===…?traduction: »
                    if s.startswith('LANGUE===', k + 1): k += 1; continue
                    francais = k + 1; attente = -99
            k += 1
        if francais < 0: sortie.append(s[i:j + 1]); i = j + 1; continue
        sortie.append(s[i:j] + defaire(s[francais:k])); i = k + 1


def clair(s):
    """Le texte d'une chaîne, échappements compris."""
    def un(m):
        e = m[1]
        if e[0] in 'ux' and len(e) > 1: return chr(int(e[1:].strip('{}'), 16))
        return ECHAP.get(e, e)
    return re.sub(r'\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])', un, s)


def fin_regex(s, i):
    classe = False; i += 1
    while s[i] != '/' or classe:
        if s[i] == '\\': i += 1
        elif s[i] == '[': classe = True
        elif s[i] == ']': classe = False
        i += 1
    return i + 1


class Code:
    def __init__(self, textes):
        self.t, self.vus, self.absents = textes, set(), []  # textes : {langue: {français: traduction}}
        self.manque = {l: set() for l in AUTRES}

    def noter(self, cle):
        if re.search(r'[à-ÿœ’]', cle) and ' ' in cle and len(cle) < 400 and not re.search(r'gl_|vec[234]|[{};]\s*\w+:', cle): self.absents.append(cle)

    def connu(self, cle):
        ou = [l for l in AUTRES if cle in self.t[l]]
        if ou:
            self.vus.add(cle)
            for l in AUTRES:
                if l not in ou: self.manque[l].add(cle)
        return ou

    def bloc(self, s, i, gabarit=False):
        """Lit le code à partir de i. Rend (version multilingue, {langue: version seule}, position de fin). gabarit : s'arrête à l'accolade qui ferme ${…}."""
        fr, tr, prec, prec2, piles = [], {l: [] for l in AUTRES}, '', '', []
        n = len(s)
        def mettre(a, b=None):
            fr.append(a)
            for l in AUTRES: tr[l].append(a if b is None else b[l])
        def fini(i): return ''.join(fr), {l: ''.join(v) for l, v in tr.items()}, i
        while i < n:
            c = s[i]
            if c.isspace(): mettre(c); i += 1; continue
            if s.startswith('//', i):
                j = s.find('\n', i); j = n if j < 0 else j; mettre(s[i:j]); i = j; continue
            if s.startswith('/*', i):
                j = s.index('*/', i) + 2; mettre(s[i:j]); i = j; continue
            if s.startswith('(LANGUE===', i):  # un extrait déjà traduit : on n'y touche pas
                j = i; p = 0
                while True:
                    if s[j] in '\'"`': j = Code.saute(s, j); continue
                    if s[j] == '(': p += 1
                    if s[j] == ')':
                        p -= 1
                        if not p: break
                    j += 1
                mettre(s[i:j + 1]); i = j + 1; prec2, prec = prec, ')'; continue
            if c in '\'"':
                j = Code.saute(s, i); brut = s[i:j]; cle = clair(brut[1:-1])
                k = j
                while k < n and s[k].isspace(): k += 1
                nom = s[k:k + 1] == ':' and prec in ('{', ',') and piles[-1:] == ['{']
                if not nom and self.connu(cle):
                    e = {l: json.dumps(self.t[l][cle], ensure_ascii=False).replace('</', '<\\/') if cle in self.t[l] else brut for l in AUTRES}
                    mettre(choisir(e, brut), e)
                else:
                    if not nom: self.noter(cle)
                    mettre(brut)
                i = j; prec2, prec = prec, '"'; continue
            if c == '`':
                a, b, i = self.gabarit(s, i, prec); mettre(a, b); prec2, prec = prec, '"'; continue
            if c == '/' and (not prec or prec in AVANT_REGEX or prec in '(,=:[!&|?{};+-*%<>~^' ):
                j = fin_regex(s, i); mettre(s[i:j]); i = j; prec2, prec = prec, '"'; continue
            m = MOT.match(s, i)
            if m:
                mettre(m[0]); i = m.end(); prec2, prec = prec, ('x' if prec == '.' else m[0]); continue
            if c in '{([':
                piles.append(c)
            elif c in '})]':
                if c == '}' and not piles and gabarit: return fini(i)
                if piles: piles.pop()
            mettre(c); i += 1; prec2, prec = prec, c
        assert not gabarit, 'gabarit non fermé'
        return fini(i)

    @staticmethod
    def saute(s, i):
        q = s[i]; j = i + 1
        while s[j] != q:
            if s[j] == '\\': j += 1
            elif q == '`' and s.startswith('${', j):
                j += 2; p = 1
                while p:
                    if s[j] in '\'"`': j = Code.saute(s, j); continue
                    p += (s[j] == '{') - (s[j] == '}'); j += 1
                continue
            j += 1
        return j + 1

    def gabarit(self, s, i, prec):
        i += 1; morceaux, exprs, d = [], [], i
        while s[i] != '`':
            if s[i] == '\\': i += 2; continue
            if s.startswith('${', i):
                morceaux.append(s[d:i]); a, b, i = self.bloc(s, i + 2, True); exprs.append((a, b)); i += 1; d = i; continue
            i += 1
        morceaux.append(s[d:i]); i += 1
        cle = ''.join(clair(m) + ('{%d}' % k if k < len(exprs) else '') for k, m in enumerate(morceaux))
        def refaire(l): return '`' + ''.join(m + ('${' + (exprs[k][0] if l is None else exprs[k][1][l]) + '}' if k < len(exprs) else '') for k, m in enumerate(morceaux)) + '`'
        etiquette = prec and (MOT.fullmatch(prec) or prec in ')]') and prec not in AVANT_REGEX
        if not etiquette and self.connu(cle):
            def dire(l):
                if cle not in self.t[l]: return refaire(l)
                e = re.sub(r'([`\\]|\$\{)', r'\\\1', self.t[l][cle]).replace('</script', '<\\/script')
                return '`' + re.sub(r'\{(\d+)\}', lambda m: '${' + exprs[int(m[1])][1][l] + '}' if int(m[1]) < len(exprs) else m[0], e) + '`'
            e = {l: dire(l) for l in AUTRES}
            return choisir(e, refaire(None)), e, i
        self.noter(cle)
        return refaire(None), {l: refaire(l) for l in AUTRES}, i


ESPACES = re.compile(r'\s+')
TETE = ("<script>/* langue, la même pour tous les jeux de Ludaro */ var LANGUE = (() => { try { const l = localStorage.getItem('ludaro-langue'); return " + json.dumps(AUTRES) + ".includes(l) ? l : 'fr'; } catch { return 'fr'; } })(), EN_ESPAGNOL = LANGUE === 'es'; document.documentElement.lang = LANGUE;</script>")
PIED = r"""<style>#langue{position:fixed;z-index:30;top:calc(12px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));display:inline-flex;align-items:center;justify-content:center;gap:6px;box-sizing:border-box;min-height:44px;padding:4px 12px;border:1.5px solid;border-radius:10px;font:600 15px/1 Jost,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}#langue svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7}#langue:focus-visible{outline:3px solid currentColor;outline-offset:2px}#langue[hidden],body.xr #langue,body.xr #langues{display:none}header>#langue{position:static;border:1px solid var(--bord);border-radius:24px;background:none;color:inherit;min-height:48px;padding:4px 16px}@media(max-width:700px){header>#langue{min-height:44px;height:44px;padding:3px 11px}}
#langues{position:fixed;inset:0;margin:auto;box-sizing:border-box;width:min(320px,calc(100vw - 32px));height:fit-content;max-height:min(520px,calc(100% - 32px));padding:8px;border:1.5px solid;border-radius:16px;overflow:auto;overscroll-behavior:contain;font:500 17px/1.2 Jost,system-ui,sans-serif;box-shadow:0 18px 50px #0008}#langues::backdrop{background:#0008}#langues button{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:48px;padding:0 14px;border-radius:10px;cursor:pointer}#langues button:hover{background:color-mix(in srgb,currentColor 14%,transparent)}#langues button:focus-visible{outline:2px solid currentColor;outline-offset:-2px}#langues [aria-current]{font-weight:700;background:color-mix(in srgb,currentColor 18%,transparent)}#langues small{font-size:13px;opacity:.6;text-transform:uppercase}</style>
<script id="deux-langues">/* menu des langues, et textes de la page */
{
  const LISTE = /*@LISTE@*/, TOUS = /*@TEXTES@*/, T = TOUS[LANGUE], net = s => s.replace(/\s+/g, ' ').trim();
  const mettre = r => {
    const w = document.createTreeWalker(r, 5);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 3) { if (/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) continue; const t = T[net(n.data)]; if (t !== undefined) n.data = n.data.match(/^\s*/)[0] + t + n.data.match(/\s*$/)[0]; }
      else { for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const t = n.hasAttribute(a) && T[net(n.getAttribute(a))]; if (t) n.setAttribute(a, t); } if (n.content && n.nodeName === 'TEMPLATE') mettre(n.content); }
    }
  };
  if (T) { mettre(document.body); if (T[document.title]) document.title = T[document.title]; }
  const DIRE = { fr: 'Langue', en: 'Language', es: 'Idioma', eo: 'Lingvo' }[LANGUE] || 'Language';
  const b = document.createElement('button'), d = document.createElement('dialog'), lien = document.getElementById('biblio'), entree = document.getElementById('accueil');
  b.id = 'langue'; b.type = 'button'; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-6 6-6 12 0 18 6-6 6-12 0-18"/></svg><span>' + LANGUE.toUpperCase() + '</span>';
  b.setAttribute('aria-label', DIRE); b.title = DIRE; b.setAttribute('aria-haspopup', 'dialog');
  d.id = 'langues'; d.setAttribute('aria-label', DIRE);
  for (const [code, nom] of LISTE) {
    const c = document.createElement('button'); c.type = 'button'; c.lang = code; c.innerHTML = '<span></span><small></small>'; c.firstChild.textContent = nom; c.lastChild.textContent = code;
    if (code === LANGUE) c.setAttribute('aria-current', 'true');
    c.onclick = () => { if (code === LANGUE) return d.close(); try { localStorage.setItem('ludaro-langue', code); } catch { } location.reload(); };
    d.append(c);
  }
  d.onclick = e => { if (e.target === d) d.close(); };  // toucher à côté referme
  for (const e of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'touchstart']) d.addEventListener(e, x => x.stopPropagation());
  b.onclick = () => { const s = getComputedStyle(lien || document.body), plein = !/transparent|, 0\)$/.test(s.backgroundColor); d.style.background = plein ? s.backgroundColor : '#1e2124'; d.style.color = plein ? s.color : '#f2f0ea'; d.showModal(); };
  // à côté de « Tous les jeux », avec ses couleurs, et seulement à l'accueil : changer de langue recharge la page
  const placer = () => {
    const r = lien.getBoundingClientRect(), s = getComputedStyle(lien);
    b.hidden = !r.width || document.body.dataset.etat === 'menu' || !!(entree && entree.hidden); if (b.hidden) return;
    b.style.right = r.left > innerWidth / 2 ? innerWidth - r.left + 8 + 'px' : '';
    b.style.background = s.backgroundColor; b.style.color = s.color; b.style.borderColor = s.borderTopColor;
  };
  if (!lien) (document.querySelector('header') || document.body).append(b); else document.body.append(b);
  document.body.append(d);
  if (lien) { placer(); new ResizeObserver(placer).observe(lien); addEventListener('resize', placer); const o = new MutationObserver(placer); o.observe(document.body, { attributes: true, attributeFilter: ['data-etat'] }); if (entree) o.observe(entree, { attributes: true, attributeFilter: ['hidden'] }); }
}
</script>
"""


def lire_langues(fichier):
    f = pathlib.Path(fichier)
    noms = {l: f if l == 'es' else f.with_suffix(f'.{l}.json') for l in AUTRES}
    return {l: json.loads(n.read_text(encoding='utf-8')) if n.exists() else {} for l, n in noms.items()}


def traduire(page, fichier, muet=False):
    d = lire_langues(fichier); textes = {l: d[l].get('textes', {}) for l in AUTRES}
    page = re.sub(r'<style>#langue\{[\s\S]*?</style>\n<script id="deux-langues">[\s\S]*?</script>\n', '', page)
    page = defaire(re.sub(r'<script>/\* langue, la même pour tous[\s\S]*?</script>', '', page))
    # extraits : une même expression française reçoit toutes ses traductions d'un coup
    extraits = {}
    for l in AUTRES:
        for x in d[l].get('extraits', []):
            a, b = x[-2:]; extraits.setdefault((x[0] if len(x) == 3 else a, a), {})[l] = b
    for (autour, a), trad in extraits.items():
        bon = autour.replace(a, choisir({l: trad.get(l, a) for l in AUTRES}, a))
        page, n = re.subn(r'(?<![\w$.])' + re.escape(autour), lambda m: bon, page)
        if not n: print('  extrait introuvable :', autour)
    code = Code(textes)
    def script(m):
        if 'src=' in m[1] or 'json' in m[1]: return m[0]
        return f'<script{m[1]}>{code.bloc(m[2], 0)[0]}</script>'
    page = re.sub(r'<script([^>]*)>([\s\S]*?)</script>', script, page)
    # textes écrits dans la page
    corps = page[page.index('<body'):]; html = re.sub(r'<(script|style|svg)[\s\S]*?</\1>', '<i>', corps)
    dits = [ESPACES.sub(' ', x).strip() for x in re.findall(r'>([^<]+)<', html) + re.findall(r'(?:aria-label|title|placeholder|alt)="([^"]+)"', html) + re.findall(r'<title>([^<]+)', page)]
    dom = {}
    for l in AUTRES:
        visibles = {**textes[l], **d[l].get('page', {})}; dom[l] = {x: visibles[x] for x in dits if x in visibles}
    tous = {x for l in AUTRES for x in dom[l]}
    for l in AUTRES: code.manque[l] |= tous - set(dom[l])
    for x in dits:
        if x not in tous and re.search(r'[a-zà-ÿ]{3}', x): code.noter(x + ' é')
    page = page.replace('<head>', '<head>' + TETE, 1)
    fin = re.search(r'(?:\s*<script(?:(?!</script>)[\s\S])*</script>)*\s*(?:</body>)?\s*(?:</html>)?\s*$', page).start()
    pied = PIED.replace('/*@LISTE@*/', json.dumps(LANGUES, ensure_ascii=False)).replace('/*@TEXTES@*/', json.dumps(dom, ensure_ascii=False).replace('</', '<\\/'))
    page = page[:fin] + '\n' + pied + page[fin:].lstrip('\n')
    if not muet:
        absents = sorted({x.removesuffix(' é') for x in code.absents})
        print(f'  langues : {len(code.vus)} textes de code, {len(tous)} de page')
        if absents: print('  restent en français :', *absents, sep='\n    ')
        for l in AUTRES:
            if code.manque[l]: print(f'  manquent en {l} :', len(code.manque[l]), *sorted(code.manque[l])[:40], sep='\n    ')
    traduire.dernier = code
    return page


if __name__ == '__main__':
    p = pathlib.Path(sys.argv[1]); p.write_text(traduire(p.read_text(encoding='utf-8'), sys.argv[2]), encoding='utf-8')
