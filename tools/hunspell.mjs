/**
 * Lecture minimale d'un dictionnaire Hunspell (`.aff` + `.dic`).
 *
 * Deux usages, et seulement ceux-là :
 *
 * — **les racines** (`stems`) : un `.dic` liste des entrées de dictionnaire,
 *   pas des formes fléchies. « gehen », « Blume », « schön » y sont ; « ging »,
 *   « Blumen », « schönsten » en sont dérivés par les affixes. C'est ce qui
 *   sert à reconnaître un lemme ;
 *
 * — **les formes** (`expand`) : l'application des préfixes et suffixes à
 *   chaque racine, ce que `unmunch` faisait. Elle sert à l'allemand, dont la
 *   liste acceptée était trop courte (audit P1-4 : 28 noms courants sur 46
 *   refusés).
 *
 * Les mots composés de l'allemand (« Gartenstuhl ») ne sont pas générés : il y
 * en a une infinité, et les règles de composition de Hunspell ne se
 * déroulent pas. Les composés les plus courants figurent déjà comme racines.
 */

/** Découpe une chaîne de drapeaux selon le format déclaré (`FLAG`). */
function splitFlags(raw, format) {
  if (!raw) return [];
  if (format === 'long') return raw.match(/../gu) ?? [];
  if (format === 'num') return raw.split(',').filter(Boolean);
  return [...raw];
}

export function parseAff(text) {
  const aff = {
    flag: 'char',
    aliases: [],
    needAffix: null,
    onlyInCompound: null,
    forbidden: null,
    circumfix: null,
    prefixes: new Map(),
    suffixes: new Map(),
  };
  const lines = text.split(/\r?\n/u);
  for (let i = 0; i < lines.length; i += 1) {
    const parts = lines[i].trim().split(/\s+/u);
    const [tag] = parts;
    if (tag === 'FLAG') aff.flag = parts[1] === 'UTF-8' ? 'char' : parts[1];
    else if (tag === 'AF' && parts.length === 2 && /^\d+$/u.test(parts[1]) && aff.aliases.length === 0) {
      // L'en-tête « AF n » annonce n lignes d'alias ; on les lit au fil de l'eau.
    } else if (tag === 'AF' && parts.length >= 2) aff.aliases.push(parts[1]);
    else if (tag === 'NEEDAFFIX') aff.needAffix = parts[1];
    else if (tag === 'ONLYINCOMPOUND') aff.onlyInCompound = parts[1];
    else if (tag === 'FORBIDDENWORD') aff.forbidden = parts[1];
    else if (tag === 'CIRCUMFIX') aff.circumfix = parts[1];
    else if ((tag === 'PFX' || tag === 'SFX') && parts.length === 4 && /^[YN]$/u.test(parts[2])) {
      const table = tag === 'PFX' ? aff.prefixes : aff.suffixes;
      const flag = parts[1];
      const count = Number(parts[3]);
      const rules = [];
      for (let k = 1; k <= count; k += 1) {
        const rule = (lines[i + k] ?? '').trim().split(/\s+/u);
        const [strip, addRaw = '', cond = '.'] = [rule[2], rule[3], rule[4]];
        const [add, contRaw] = addRaw.split('/');
        rules.push({
          strip: strip === '0' ? '' : strip,
          add: add === '0' ? '' : add,
          cont: contRaw ?? '',
          cond: new RegExp(tag === 'PFX' ? `^${cond}` : `${cond}$`, 'u'),
        });
      }
      table.set(flag, { cross: parts[2] === 'Y', rules });
      i += count;
    }
  }
  return aff;
}

/** Les entrées d'un `.dic` : le mot et ses drapeaux. */
export function parseDic(text, aff) {
  const out = [];
  const lines = text.split(/\r?\n/u);
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i].split(/\t|\s+[a-z]{2}:/u)[0].trim();
    if (line === '') continue;
    // Une barre échappée appartient au mot ; la première barre libre ouvre les drapeaux.
    const match = /^((?:\\\/|[^/])+)(?:\/(\S*))?/u.exec(line);
    if (!match) continue;
    const word = match[1].replace(/\\\//gu, '/');
    let raw = match[2] ?? '';
    if (/^\d+$/u.test(raw) && aff.aliases.length > 0) raw = aff.aliases[Number(raw) - 1] ?? '';
    out.push({ word, flags: splitFlags(raw, aff.flag) });
  }
  return out;
}

function applyRules(word, entry, isPrefix) {
  const out = [];
  for (const rule of entry.rules) {
    if (!rule.cond.test(word)) continue;
    if (isPrefix) {
      if (rule.strip && !word.startsWith(rule.strip)) continue;
      out.push({ form: rule.add + word.slice(rule.strip.length), cont: rule.cont });
    } else {
      if (rule.strip && !word.endsWith(rule.strip)) continue;
      out.push({ form: word.slice(0, word.length - rule.strip.length) + rule.add, cont: rule.cont });
    }
  }
  return out;
}

/**
 * Toutes les formes d'une entrée.
 *
 * Suffixes, puis un second niveau de suffixes porté par le premier
 * (« continuation »), puis les préfixes croisés quand les deux le
 * permettent. Une forme qui porte encore un drapeau « a besoin d'un affixe »
 * ou « seulement en composé » n'est pas un mot autonome.
 */
export function expand(entry, aff) {
  const flags = new Set(entry.flags);
  const forms = new Set();
  const banned = (contFlags) =>
    contFlags.includes(aff.needAffix) || contFlags.includes(aff.onlyInCompound) || contFlags.includes(aff.circumfix);
  if (flags.has(aff.forbidden)) return forms;
  if (!flags.has(aff.needAffix) && !flags.has(aff.onlyInCompound)) forms.add(entry.word);

  const suffixed = [];
  for (const flag of flags) {
    const table = aff.suffixes.get(flag);
    if (!table) continue;
    for (const { form, cont } of applyRules(entry.word, table, false)) {
      const contFlags = splitFlags(cont, aff.flag);
      suffixed.push({ form, cross: table.cross, contFlags });
      if (!banned(contFlags)) forms.add(form);
      for (const flag2 of contFlags) {
        const table2 = aff.suffixes.get(flag2);
        if (!table2) continue;
        for (const second of applyRules(form, table2, false)) {
          if (!banned(splitFlags(second.cont, aff.flag))) forms.add(second.form);
        }
      }
    }
  }
  for (const flag of flags) {
    const table = aff.prefixes.get(flag);
    if (!table) continue;
    for (const { form, cont } of applyRules(entry.word, table, true)) {
      if (!banned(splitFlags(cont, aff.flag))) forms.add(form);
      if (!table.cross) continue;
      for (const suffix of suffixed) {
        if (!suffix.cross || banned(suffix.contFlags)) continue;
        const base = suffix.form;
        // Le préfixe se pose sur la forme suffixée s'il s'y applique encore.
        for (const crossed of applyRules(base, table, true)) forms.add(crossed.form);
      }
    }
  }
  return forms;
}

/**
 * Les formes qu'une entrée engendre en **un seul** affixe (sans continuation
 * ni croisement). Peu coûteux même pour l'italien, et suffisant pour
 * reconnaître qu'une « racine » du dictionnaire est en fait la forme fléchie
 * d'une autre : BANCOS (de banco), ANDANDO (de andare), AKTEN (de Akte).
 */
export function firstLevel(entry, aff) {
  const forms = new Set();
  for (const flag of new Set(entry.flags)) {
    for (const [table, isPrefix] of [[aff.suffixes.get(flag), false], [aff.prefixes.get(flag), true]]) {
      if (!table) continue;
      for (const { form } of applyRules(entry.word, table, isPrefix)) if (form !== entry.word) forms.add(form);
    }
  }
  return forms;
}
