export const CITY_ACCESSORIES = [
  { id: 'none', name: 'No accessory', shade: '#9cabbc' },
  { id: 'glasses', name: 'Round Glasses', shade: '#b8d7eb' },
  { id: 'shades', name: 'Sunglasses', shade: '#86afdf' },
  { id: 'clip', name: 'Ribbon Clip', shade: '#ff9db5' },
  { id: 'headband', name: 'Headband', shade: '#7ddecf' },
  { id: 'hoops', name: 'Gold Hoops', shade: '#ffd57b' },
  { id: 'drops', name: 'Pearl Drops', shade: '#dfc8fc' },
  { id: 'pearls', name: 'Pearl Strand', shade: '#ffe9db' },
  { id: 'choker', name: 'Choker', shade: '#de8899' },
  { id: 'scarf', name: 'Knit Scarf', shade: '#db6178' },
  { id: 'satchel', name: 'Crossbody Bag', shade: '#d5a372' },
];

// Coordinates follow the head. Only the face and hair keep this origin while crawling.
export function drawCityAccessory(rect, id, sway = 0, headOnly = false) {
  const ink = '#322338';
  const pearl = '#fff8ee';
  const gold = '#ffcb5e';
  if (id === 'glasses') {
    // Leave the lens clear for the eye and its blink.
    rect(-2, 4, 4, 1, ink);
    rect(1, 5, 1, 1, ink);
    rect(2, 3, 3, 1, ink);
    rect(5, 4, 1, 2, ink);
    rect(2, 6, 3, 1, ink);
    rect(2, 4, 1, 1, '#ceefff');
    rect(0, 4, 1, 1, gold);
  } else if (id === 'shades') {
    rect(-2, 4, 8, 1, '#191831');
    rect(1, 4, 5, 2, '#191831');
    rect(2, 6, 3, 1, '#373556');
    rect(2, 5, 2, 1, '#516799');
    rect(4, 4, 1, 1, '#91c8e5');
  } else if (id === 'clip') {
    rect(-6, 2, 2, 3, '#bb406e');
    rect(-3, 2, 2, 3, '#bb406e');
    rect(-6, 2, 1, 2, '#ffacc0');
    rect(-2, 2, 1, 2, '#ffacc0');
    rect(-5, 4, 1, 2, '#ec628a');
    rect(-3, 4, 1, 2, '#ec628a');
    rect(-4, 3, 1, 2, pearl);
  } else if (id === 'headband') {
    rect(-2, -1, 4, 2, '#268d88');
    rect(-3, 0, 2, 2, '#268d88');
    rect(-4, 2, 2, 3, '#268d88');
    rect(-2, -1, 3, 1, '#a2f2d4');
    rect(-3, 0, 1, 2, '#78dbbe');
    rect(-4, 2, 1, 2, '#78dbbe');
  } else if (id === 'hoops') {
    rect(-3, 6, 2, 1, gold);
    rect(-4, 7, 1, 2, '#ffef99');
    rect(-1, 7, 1, 2, '#ca782f');
    rect(-3, 9, 2, 1, gold);
  } else if (id === 'drops') {
    rect(-2, 6, 1, 2, gold);
    rect(-3, 8, 2, 2, '#bba4df');
    rect(-3, 8, 1, 1, pearl);
    rect(-2, 10, 1, 1, pearl);
  } else if (headOnly) {
    return;
  } else if (id === 'pearls') {
    rect(-3, 9, 1, 1, pearl);
    rect(-2, 10, 1, 1, '#f2d6d7');
    rect(-1, 11, 2, 1, pearl);
    rect(1, 10, 1, 1, '#f2d6d7');
    rect(2, 9, 1, 1, pearl);
    rect(0, 12, 1, 1, gold);
  } else if (id === 'choker') {
    rect(-3, 9, 6, 1, ink);
    rect(-1, 10, 2, 1, gold);
    rect(0, 11, 1, 1, '#ee4872');
  } else if (id === 'scarf') {
    rect(-5, 9, 9, 2, '#952740');
    rect(-4, 9, 8, 1, '#f57376');
    rect(-5, 10, 3, 2, '#ce3e57');
    rect(-6 + sway, 12, 3, 4, '#952740');
    rect(-6 + sway, 12, 2, 3, '#ce3e57');
    rect(-6 + sway, 15, 3, 1, '#ffb589');
  } else if (id === 'satchel') {
    for (let i = 0; i < 5; i++) {
      rect(-i, 10 + i, 2, 1, '#633839');
      rect(-i, 10 + i, 1, 1, '#d28b57');
    }
    rect(-7, 14, 6, 4, '#60363a');
    rect(-6, 15, 4, 3, '#ad603b');
    rect(-7, 14, 6, 2, '#d28b57');
    rect(-6, 14, 4, 1, '#efa86e');
    rect(-5, 16, 2, 1, gold);
  }
}
