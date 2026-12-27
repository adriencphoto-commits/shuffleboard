/* ============================================================
   VERDICT : la fin de partie change selon le match (serré, large,
   remontée, record…). Le même mot ne revient pas tout de suite,
   même d'un jeu à l'autre.
   ============================================================ */
const Verdict = {
  r: null, pire: [0, 0],
  MOTS: [
    { // gagné
      normal: ['Gagné !', 'Victoire !', 'Belle partie !', 'C’est dans la poche !', 'Et voilà !'],
      serre: ['Sur le fil !', 'Gagné d’un souffle !', 'Quel suspense !', 'De justesse !'],
      large: ['Sans discussion !', 'Quelle leçon !', 'Haut la main !', 'Intouchable !'],
      remonte: ['Quelle remontée !', 'Renversant !', 'Revenu de loin !'],
      longue: ['Quelle bataille !', 'De haute lutte !', 'Gagné à l’usure !'],
      record: ['Nouveau record !', 'Record battu !', 'Du jamais vu !'],
    },
    { // perdu
      normal: ['Perdu', 'Pas cette fois', 'Raté pour cette fois', 'Partie perdue'],
      serre: ['Perdu d’un souffle', 'Si près du but', 'À un rien près', 'Ça se joue à rien'],
      large: ['Rude leçon', 'Sévère', 'Journée sans', 'On oublie vite'],
      remonte: ['Rattrapé', 'Ça t’a échappé', 'Tu la tenais'],
      longue: ['Perdu à l’usure', 'Belle résistance', 'Tu as tout tenté'],
    },
  ],
  // ce que dit l'adversaire : [il a perdu, il a gagné]
  DITS: {
    neutre: [{ normal: ['Belle partie, je t’offre un café', 'Bien joué', 'Tu m’as eu'], serre: ['À un rien près', 'J’y ai cru jusqu’au bout'], large: ['Je n’ai rien vu passer', 'Tu joues tous les jours ?'], remonte: ['Je pensais avoir gagné, moi', 'Je me suis endormi'] }, { normal: ['Une autre ?', 'Bonne partie', 'On remet ça ?'], serre: ['J’ai eu chaud', 'Tu méritais mieux'], large: ['Tu t’échauffais, non ?', 'La prochaine sera la bonne'], remonte: ['Il ne faut jamais me laisser revenir', 'J’ai eu de la chance'] }],
    gege: [{ normal: ['J’ai tout donné', 'Allez, revanche', 'Mouais, un coup de bol'], serre: ['Oh, si près !', 'C’est la table qui penche'], large: ['Fallait que je m’échauffe', 'Bon, on dit que ça comptait pas'], remonte: ['Je t’ai laissé revenir, par politesse', 'J’ai fêté ça trop tôt'] }, { normal: ['Qui ne tente rien…', 'Et paf !', 'C’est ma tournée !'], serre: ['Ouh, j’ai transpiré', 'Au culot, toujours au culot'], large: ['T’as rien vu, hein ?', 'Je joue de l’autre main, la prochaine ?'], remonte: ['Jamais enterré, le Gégé !', 'Tu fêtais déjà, avoue'] }],
    mado: [{ normal: ['Bien joué, petit', 'Tu as bien appris', 'Je te la laisse'], serre: ['Un cheveu, mon petit', 'Tu m’as fait peur'], large: ['Eh bien, tu as mangé quoi ?', 'Je vais nettoyer mes lunettes'], remonte: ['Tu ne lâches rien, c’est bien', 'J’ai compté trop vite'] }, { normal: ['Rien ne presse, tu vois', 'La patience, mon petit', 'Encore une ?'], serre: ['C’était moins une', 'Tu te rapproches, petit'], large: ['Va boire un peu d’eau', 'Je t’attendais là'], remonte: ['Le match dure jusqu’à la fin', 'Tu vois, rien n’est joué'] }],
    nino: [{ normal: ['Pas mal du tout', 'Je note', 'La prochaine est pour moi'], serre: ['Un détail, ça se joue à un détail', 'J’avais tout calculé. Presque'], large: ['Je faisais un test', 'On ne le raconte à personne'], remonte: ['Je t’ai cru fini', 'Joli retour, je dois dire'] }, { normal: ['Tout en finesse', 'Joli, non ?', 'Comme prévu'], serre: ['Je voulais du suspense', 'J’ai tremblé, un peu'], large: ['Tu regardais où ?', 'Je peux jouer les yeux fermés'], remonte: ['C’était un piège', 'Je te laissais prendre confiance'] }],
    lulu: [{ normal: ['Profite, c’est offert', 'Oh, on se réveille', 'Bon, celle-là est pour toi'], serre: ['Ça, je le mets sur ta note', 'À un verre près'], large: ['Et moi qui te croyais client', 'Je retourne à mon comptoir'], remonte: ['J’ai eu le dos tourné une minute', 'Je servais, ça compte pas'] }, { normal: ['C’est ma table, chéri', 'Je te la mets sur ta note ?', 'Suivant !'], serre: ['T’as failli boire gratis', 'J’ai failli lâcher mon torchon'], large: ['Va t’asseoir, je t’apporte un verre', 'Je ferme, là, non ?'], remonte: ['Le dernier service, c’est moi', 'On ne vend pas la peau de Lulu'] }],
    adrien: [{ normal: ['J’ai pas bu mon café, ça compte pas', 'On se cale un call après la réu ?', 'Je prends l’action de m’entraîner'], serre: ['À un pixel près', 'C’est la latence'], large: ['Je vais couper ma caméra', 'On va dire que c’était une bêta'], remonte: ['J’avais déjà écrit le compte rendu', 'Régression en production'] }, { normal: ['Formé à la Villette', 'Je m’entraîne en VR, moi', 'À date, je domine'], serre: ['Livré juste avant la deadline', 'C’était dans le planning'], large: ['Je t’envoie le replay ?', 'Un café, et je recommence'], remonte: ['J’ai corrigé le bug à la mi-temps', 'Version deux, tout de suite mieux'] }],
    andrea: [{ normal: ['Digne d’un bon nanar', 'Attends, je finis mon café', 'Mal écrit, cette fin'], serre: ['Quel scénario, quand même', 'Coupé au montage'], large: ['Je demande un remake', 'Plus long que le Seigneur des Anneaux, ce match'], remonte: ['Le méchant revient toujours', 'Je ne l’avais pas vu venir, ce rebondissement'] }, { normal: ['Mieux écrit qu’un nanar', 'La Villette, école de la vie', 'Générique !'], serre: ['Du grand cinéma', 'J’ai gardé le suspense'], large: ['Un court métrage, ce match', 'Tu étais figurant ?'], remonte: ['Le retour du héros', 'Tout est dans le dernier acte'] }],
  },
  // la réaction autour de la table : [son, volume, vitesse], plusieurs possibles
  SALLE: [
    { normal: [[['joie', 1], ['salle-bravo', 0.7]], [['salle-bravo', 1]], [['joie', 0.9, 1.05], ['joie', 0.7, 0.92]]], serre: [[['salle-explose', 1.1]], [['salle-explose', 1], ['salle-bravo', 0.7]]], large: [[['salle-bravo', 1], ['salle-rires', 0.7]], [['joie', 1], ['salle-rires', 0.7]]] },
    { normal: [[['contre', 0.8]], [['salle-bravo', 0.55, 0.96]]], serre: [[['salle-oh', 1]], [['salle-oh', 0.9, 0.95], ['salle-bravo', 0.5]]], large: [[['salle-rires', 0.9]], [['contre', 0.8], ['salle-rires', 0.6]]] },
  ],
  raz() { this.pire = [0, 0]; this.r = null; },
  suivre(moi, lui) { if (!moi && !lui) return; this.pire = [Math.max(this.pire[0], lui - moi), Math.max(this.pire[1], moi - lui)]; }, // plus gros retard de chacun
  // au hasard, sans reprendre les derniers tirages
  tirer(k, L) {
    if (!L || !L.length) return ''; let m = this.m; if (!m) { try { m = JSON.parse(localStorage.getItem('ludaro-verdicts')); } catch (e) { } m = this.m = m && typeof m === 'object' ? m : {}; }
    const vus = (Array.isArray(m[k]) ? m[k] : []).slice(-Math.min(3, L.length - 1) || L.length), pris = L.length > 1 ? L.map((_, i) => i).filter(i => !vus.includes(i)) : [0], i = pris[Math.floor(Math.random() * pris.length)];
    m[k] = [...vus, i].slice(-3); try { localStorage.setItem('ludaro-verdicts', JSON.stringify(m)); } catch (e) { } return L[i];
  },
  // d : 0 gagné, 1 perdu ; moi, lui : le score ; genre : imposé quand il n'y a pas de score
  rendre({ d, moi, lui, genre, style, dits, mots, sansDit, nom }) {
    const score = Number.isFinite(moi) && Number.isFinite(lui), a = Math.max(moi, lui), b = Math.min(moi, lui), p = this.pire[d]; // p : le retard qu'avait le vainqueur
    const g = genre || (!score || a <= b ? 'normal' : p >= Math.max(2, a * 0.3) ? 'remonte' : a - b <= Math.max(1, a * 0.12) ? 'serre' : b <= a * 0.35 ? 'large' : 'normal');
    const D = dits || (this.DITS[style] || [])[d], pers = D && !sansDit ? this.tirer('d' + d + g + (style || ''), D[g] || D[g === 'longue' ? 'serre' : 'normal'] || D.normal) : '';
    const phrase = !score || genre ? '' : g === 'remonte' ? d ? `Tu menais de ${p}, et puis plus rien.` : `Mené de ${p}, tu as tout repris.` : g === 'serre' ? d ? `${moi} à ${lui}, il a manqué si peu.` : `${moi} à ${lui}, il ne fallait pas trembler.` : g === 'large' ? d ? `${moi} à ${lui}, la revanche s’impose.` : `${moi} à ${lui}, sans trembler.` : '';
    return this.r = { d, g, mot: this.tirer('m' + d + g, mots || this.MOTS[d][g] || this.MOTS[d].normal), dit: pers, cite: pers ? `« ${pers} »` : '', phrase, sous: phrase && (!pers || Math.random() < 0.4) ? phrase : pers ? (nom ? nom + ' : ' : '') + `« ${pers} »` : '' };
  },
  // f prêt à l'emploi pour un son { e, ctx, jouer }
  par(snd, sortie, k = 1) { return (n, v, x, d) => { if (!snd.e || !snd.e[n]) return false; setTimeout(() => snd.jouer(n, sortie(), v * k, x), d * 1000); return true; }; },
  // une des musiques de fin présentes : base, base2, base3, sans reprendre la dernière
  musique(snd, base) { return this.tirer('z' + base, [base, base + 2, base + 3].filter(n => snd.e && snd.e[n])) || base; },
  // joue la réaction ; f(son, volume, vitesse, délai) rend false si le fichier manque
  salle(f, table) {
    const r = this.r; if (!r) return false; const S = (table || this.SALLE)[r.d], g = { remonte: 'serre', longue: 'serre', record: 'serre' }[r.g] || r.g; let ok = false;
    this.tirer('s' + r.d + g, S[g] || S.normal).forEach(([n, v, x = 1], i) => { if (f(n, v, x * (0.97 + Math.random() * 0.06), i * 0.55)) ok = true; }); return ok;
  },
};
