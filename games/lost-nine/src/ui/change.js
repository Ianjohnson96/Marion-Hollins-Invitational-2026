const NUM = /[x+$]?\d+(?:\.\d+)?(?:%| m\b)?/g;
/** Two lines about the same thing: if only the numbers differ, show the old one struck out beside the new. Otherwise just the new line. */
export function change(was, will) {
  const a = was.match(NUM) ?? [], b = will.match(NUM) ?? []; if (a.length !== b.length || !a.length || was.replace(NUM, '#') !== will.replace(NUM, '#')) return will;
  let i = 0; return will.replace(NUM, (q) => { const old = a[i++]; return old === q ? q : `<s>${old}</s> <b>${q}</b>`; });
}
