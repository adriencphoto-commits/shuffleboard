"""Français et espagnol dans une même page. Original : dépôt ludaro, commun/langue.py. Copies dans les autres dépôts.

Les sources restent en français. langue.json, à côté de construire.py, donne l'espagnol :
  "textes"   : {"texte français": "texte espagnol"}, {0}, {1}… tiennent la place des ${…} dans l'ordre
  "page"     : même forme, seulement pour les textes écrits dans le HTML (un mot qui sert aussi de clé dans le code)
  "extraits" : [["expression française", "expression espagnole"]] pour les mots courts qui servent aussi de clé,
               ou [["code autour", "expression française", "expression espagnole"]] pour viser un seul endroit
Chaque texte trouvé dans le code devient (EN_ESPAGNOL?"espagnol":"français"), et les textes de la page sont remplacés
à l'ouverture. Un texte absent de langue.json reste en français, et la liste s'affiche à la construction.

Dans construire.py : page = langue.traduire(page, dossier / 'langue.json')
Page sans dossier source (accueil, babyfoot, flipper) : python3 langue.py index.html langue.json, sans risque si on recommence.
"""
import json, pathlib, re, sys

MOT = re.compile(r'[A-Za-z0-9_$\u00c0-\uffff]+')
AVANT_REGEX = {'return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'await', 'yield', 'instanceof'}
ECHAP = {'n': '\n', 't': '\t', 'r': '\r', 'b': '\b', 'f': '\f', 'v': '\v', '0': '\0', '\n': ''}
MARQUE = 'EN_ESPAGNOL'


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
        self.t, self.vus, self.absents = textes, set(), []

    def noter(self, cle):
        if re.search(r'[à-ÿœ’]', cle) and ' ' in cle and len(cle) < 400 and not re.search(r'gl_|vec[234]|[{};]\s*\w+:', cle): self.absents.append(cle)

    def bloc(self, s, i, gabarit=False, muet=False):
        """Lit le code à partir de i. Rend (version bilingue, version espagnole, position de fin). gabarit : s'arrête à l'accolade qui ferme ${…}."""
        fr, es, prec, prec2, prof, piles = [], [], '', '', 0, []
        n = len(s)
        def mettre(a, b=None): fr.append(a); es.append(a if b is None else b)
        while i < n:
            c = s[i]
            if c.isspace(): mettre(c); i += 1; continue
            if s.startswith('//', i):
                j = s.find('\n', i); j = n if j < 0 else j; mettre(s[i:j]); i = j; continue
            if s.startswith('/*', i):
                j = s.index('*/', i) + 2; mettre(s[i:j]); i = j; continue
            if s.startswith('(' + MARQUE + '?', i):  # déjà bilingue : on n'y touche pas
                j = i; p = 0
                while True:
                    if s[j] in '\'"`': j = self.saute(s, j); continue
                    if s[j] == '(': p += 1
                    if s[j] == ')':
                        p -= 1
                        if not p: break
                    j += 1
                mettre(s[i:j + 1]); i = j + 1; prec2, prec = prec, ')'; continue
            if c in '\'"':
                j = self.saute(s, i); brut = s[i:j]; cle = clair(brut[1:-1])
                k = j
                while k < n and s[k].isspace(): k += 1
                nom = s[k:k + 1] == ':' and prec in ('{', ',') and piles[-1:] == ['{']
                if not nom and cle in self.t:
                    self.vus.add(cle); e = json.dumps(self.t[cle], ensure_ascii=False).replace('</', '<\\/')
                    mettre(brut if muet else f'({MARQUE}?{e}:{brut})', e)
                else:
                    if not nom: self.noter(cle)
                    mettre(brut)
                i = j; prec2, prec = prec, '"'; continue
            if c == '`':
                a, b, i = self.gabarit(s, i, muet, prec); mettre(a, b); prec2, prec = prec, '"'; continue
            if c == '/' and (not prec or prec in AVANT_REGEX or prec in '(,=:[!&|?{};+-*%<>~^' ):
                j = fin_regex(s, i); mettre(s[i:j]); i = j; prec2, prec = prec, '"'; continue
            m = MOT.match(s, i)
            if m:
                mettre(m[0]); i = m.end(); prec2, prec = prec, ('x' if prec == '.' else m[0]); continue
            if c in '{([':
                piles.append(c)
            elif c in '})]':
                if c == '}' and not piles and gabarit: return ''.join(fr), ''.join(es), i
                if piles: piles.pop()
            mettre(c); i += 1; prec2, prec = prec, c
        assert not gabarit, 'gabarit non fermé'
        return ''.join(fr), ''.join(es), i

    def saute(self, s, i):
        q = s[i]; j = i + 1
        while s[j] != q:
            if s[j] == '\\': j += 1
            elif q == '`' and s.startswith('${', j):
                j += 2; p = 1
                while p:
                    if s[j] in '\'"`': j = self.saute(s, j); continue
                    p += (s[j] == '{') - (s[j] == '}'); j += 1
                continue
            j += 1
        return j + 1

    def gabarit(self, s, i, muet, prec):
        i += 1; morceaux, exprs, d = [], [], i
        while s[i] != '`':
            if s[i] == '\\': i += 2; continue
            if s.startswith('${', i):
                morceaux.append(s[d:i]); a, b, i = self.bloc(s, i + 2, True, muet); exprs.append((a, b)); i += 1; d = i; continue
            i += 1
        morceaux.append(s[d:i]); i += 1
        cle = ''.join(clair(m) + ('{%d}' % k if k < len(exprs) else '') for k, m in enumerate(morceaux))
        def refaire(q): return '`' + ''.join(m + ('${' + exprs[k][q] + '}' if k < len(exprs) else '') for k, m in enumerate(morceaux)) + '`'
        etiquette = prec and (MOT.fullmatch(prec) or prec in ')]') and prec not in AVANT_REGEX
        if cle in self.t and not etiquette:
            self.vus.add(cle); e = re.sub(r'([`\\]|\$\{)', r'\\\1', self.t[cle]).replace('</script', '<\\/script')
            e = '`' + re.sub(r'\{(\d+)\}', lambda m: '${' + exprs[int(m[1])][1] + '}' if int(m[1]) < len(exprs) else m[0], e) + '`'
            return (refaire(0) if muet else f'({MARQUE}?{e}:{refaire(0)})'), e, i
        self.noter(cle)
        return refaire(0), refaire(1), i


ESPACES = re.compile(r'\s+')
TETE = "<script>/* langue, la même pour tous les jeux de Ludaro */ var EN_ESPAGNOL = (() => { try { return localStorage.getItem('ludaro-langue') === 'es'; } catch { return false; } })(); if (EN_ESPAGNOL) document.documentElement.lang = 'es';</script>"
PIED = r"""<style>#langue{position:fixed;z-index:30;top:calc(12px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));display:inline-flex;align-items:center;gap:2px;box-sizing:border-box;min-height:44px;padding:4px;border:1.5px solid;border-radius:10px;font:600 15px/1 Jost,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}#langue span{display:grid;place-items:center;min-width:36px;height:33px;border-radius:7px}#langue:focus-visible{outline:3px solid currentColor;outline-offset:2px}#langue[hidden],body.xr #langue{display:none}header>#langue{position:static;border:1px solid var(--bord);border-radius:24px;background:none;color:inherit;min-height:48px;padding:4px 5px}header>#langue span{border-radius:20px;height:38px}header>#langue .oui{background:var(--texte);color:var(--fond)}@media(max-width:700px){header>#langue{min-height:44px;height:44px;padding:3px}header>#langue .oui{display:none}}</style>
<script id="deux-langues">/* bouton français / espagnol, et textes de la page */
{
  const T = /*@TEXTES@*/, net = s => s.replace(/\s+/g, ' ').trim();
  const mettre = r => {
    const w = document.createTreeWalker(r, 5);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 3) { if (/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) continue; const t = T[net(n.data)]; if (t !== undefined) n.data = n.data.match(/^\s*/)[0] + t + n.data.match(/\s*$/)[0]; }
      else { for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const t = n.hasAttribute(a) && T[net(n.getAttribute(a))]; if (t) n.setAttribute(a, t); } if (n.content && n.nodeName === 'TEMPLATE') mettre(n.content); }
    }
  };
  if (EN_ESPAGNOL) { mettre(document.body); if (T[document.title]) document.title = T[document.title]; }
  const b = document.createElement('button'), lien = document.getElementById('biblio'), entree = document.getElementById('accueil');
  b.id = 'langue'; b.type = 'button'; b.innerHTML = '<span>FR</span><span>ES</span>'; b.setAttribute('aria-label', EN_ESPAGNOL ? 'Pasar al francés' : 'Passer en espagnol');
  b.onclick = () => { try { localStorage.setItem('ludaro-langue', EN_ESPAGNOL ? 'fr' : 'es'); } catch { } location.reload(); };
  // à côté de « Tous les jeux », avec ses couleurs, et seulement à l'accueil : changer de langue recharge la page
  const placer = () => {
    const r = lien.getBoundingClientRect(), s = getComputedStyle(lien), choisi = b.children[+EN_ESPAGNOL];
    b.hidden = !r.width || document.body.dataset.etat === 'menu' || !!(entree && entree.hidden); if (b.hidden) return;
    b.style.right = r.left > innerWidth / 2 ? innerWidth - r.left + 8 + 'px' : '';
    b.style.background = s.backgroundColor; b.style.color = s.color; b.style.borderColor = s.borderTopColor; choisi.style.background = s.color; choisi.style.color = s.backgroundColor;
  };
  if (!lien) { document.querySelector('header').append(b); b.children[+EN_ESPAGNOL].className = 'oui'; } else document.body.append(b);
  if (lien) { placer(); new ResizeObserver(placer).observe(lien); addEventListener('resize', placer); const o = new MutationObserver(placer); o.observe(document.body, { attributes: true, attributeFilter: ['data-etat'] }); if (entree) o.observe(entree, { attributes: true, attributeFilter: ['hidden'] }); }
}
</script>
"""


def traduire(page, fichier, muet=False):
    d = json.loads(pathlib.Path(fichier).read_text(encoding='utf-8')); textes = d['textes']
    page = re.sub(r'<style>#langue\{[\s\S]*?</style>\n<script id="deux-langues">[\s\S]*?</script>\n', '', page).replace(TETE, '')
    for x in d.get('extraits', []):
        a, b = x[-2:]; autour = x[0] if len(x) == 3 else a; bon = autour.replace(a, f'({MARQUE}?{b}:{a})')
        if bon in page: continue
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
    visibles = {**textes, **d.get('page', {})}; dom = {x: visibles[x] for x in dits if x in visibles}
    for x in dits:
        if x not in visibles and re.search(r'[a-zà-ÿ]{3}', x): code.noter(x + ' é')
    page = page.replace('<head>', '<head>' + TETE, 1)
    fin = re.search(r'(?:\s*<script(?:(?!</script>)[\s\S])*</script>)*\s*(?:</body>)?\s*(?:</html>)?\s*$', page).start() + 0
    page = page[:fin] + '\n' + PIED.replace('/*@TEXTES@*/', json.dumps(dom, ensure_ascii=False).replace('</', '<\\/')) + page[fin:].lstrip('\n')
    if not muet:
        absents = sorted({x.removesuffix(' é') for x in code.absents if MARQUE not in x})
        print(f'  espagnol : {len(code.vus)} textes de code, {len(dom)} de page')
        if absents: print('  restent en français :', *absents, sep='\n    ')
    code.dom = dom; traduire.dernier = code
    return page


if __name__ == '__main__':
    p = pathlib.Path(sys.argv[1]); p.write_text(traduire(p.read_text(encoding='utf-8'), sys.argv[2]), encoding='utf-8')
