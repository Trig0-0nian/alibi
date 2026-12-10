/* Alibi casebook.
   Every case is a solved problem whose final answer is genuinely correct,
   reached by a method that is genuinely wrong. Each case carries the true rule
   and the flawed method as functions of one input, so the learner can run both. */
(function () {
  const A = (window.A = window.A || {});

  const trim = (n, d = 2) => {
    if (!isFinite(n)) return '–';
    const s = (Math.round(n * 10 ** d) / 10 ** d).toFixed(d);
    return s.replace(/\.?0+$/, '');
  };
  const sup = (n) => String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
  const money = (n) => Math.round(n).toLocaleString('en-US');
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  A.fmt = { trim, money };

  A.CASES = [
    {
      id: 'cancel',
      subject: 'Fractions',
      title: 'The shortcut',
      input: { sym: 'd', label: 'middle digit', min: 1, max: 9, step: 1, orig: 6, unit: '' },
      problem: (d) => `Simplify the fraction <span class="var">1${d}/${d}4</span>.`,
      work: [
        (d) => `Look at 1${d}/${d}4.`,
        (d) => `Both numbers have a ${d} in them.`,
        { lie: true, t: (d) => `Cross out the ${d} on top and the ${d} underneath.` },
        () => `That leaves 1/4.`,
      ],
      answer: () => '1/4',
      truth: (d) => (10 + d) / (10 * d + 4),
      method: () => 0.25,
      showTruth: (d) => `${10 + d}/${10 * d + 4} = ${trim((10 + d) / (10 * d + 4), 3)}`,
      showMethod: () => '1/4 = 0.25',
      xText: (d) => `1${d}/${d}4`,
      lieNote: 'Since when?',
      hint: 'Every other digit is worth a try.',
      whyQ: 'Why did crossing out the 6s work for 16/64?',
      why: [
        { ok: true, t: 'Digits can’t be cancelled, only common factors can. 16/64 is 16×1 over 16×4. Crossing out the 6s just landed on the same value.', r: 'Right. The working got there by accident.' },
        { t: 'Matching digits always cancel, as long as they sit in the same place.', r: 'You just broke it with a different digit. Try 19/95 in your head: it works there too, but 12/24 doesn’t.' },
        { t: 'It works because 6 is an even number.', r: '2, 4 and 8 are even, and every one of them breaks it.' },
      ],
      close: 'Among two-digit fractions, only four survive this trick: 16/64, 19/95, 26/65 and 49/98.',
      tol: 0.005,
    },
    {
      id: 'garden',
      subject: 'Geometry',
      title: 'The garden',
      input: { sym: 's', label: 'side length', min: 1, max: 10, step: 0.5, orig: 4, unit: 'm' },
      problem: (s) => `A square garden has sides of <span class="var">${trim(s)} m</span>. What is its area?`,
      work: [
        () => 'A square has 4 equal sides.',
        (s) => `Each side is ${trim(s)} m.`,
        { lie: true, t: () => 'Area = number of sides × length of one side.' },
        (s) => `4 × ${trim(s)} = ${trim(4 * s)} m²`,
      ],
      answer: (s) => `${trim(4 * s)} m²`,
      truth: (s) => s * s,
      method: (s) => 4 * s,
      showTruth: (s) => `${trim(s * s)} m²`,
      showMethod: (s) => `${trim(4 * s)} m²`,
      xText: (s) => `${trim(s)} m`,
      lieNote: 'Is that area?',
      hint: 'Think about a much smaller garden, or a much bigger one.',
      whyQ: 'Why did it work for a 4 m garden?',
      why: [
        { ok: true, t: 'Sides × length is the distance around the edge. Area is side × side. For a 4 m square both happen to be 16.', r: 'Exactly. They measured the fence and got lucky.' },
        { t: 'For squares, area and perimeter are always equal.', r: 'Only at 4 m. A 10 m square has 100 m² inside and 40 m around.' },
        { t: 'The answer should be in m, not m².', r: 'Units matter, but the number itself is wrong at every other size.' },
      ],
      close: '4 m is the only size where a square’s area and perimeter share a number.',
    },
    {
      id: 'arctic',
      subject: 'Science',
      title: 'The cold morning',
      input: { sym: 'C', label: 'Celsius reading', min: -80, max: 120, step: 1, orig: -40, unit: '°C' },
      problem: (c) => `A weather station reads <span class="var">${c} °C</span>. What is that in Fahrenheit?`,
      work: [
        (c) => `The reading is ${c} °C.`,
        () => 'Both scales measure temperature in degrees.',
        { lie: true, t: () => 'So the number stays the same. Only the letter changes.' },
        (c) => `${c} °F`,
      ],
      answer: (c) => `${c} °F`,
      truth: (c) => 1.8 * c + 32,
      method: (c) => c,
      showTruth: (c) => `${trim(1.8 * c + 32, 1)} °F`,
      showMethod: (c) => `${c} °F`,
      xText: (c) => `${c} °C`,
      lieNote: 'Same number?',
      hint: 'Try a warm day.',
      whyQ: 'Why did it work at −40?',
      why: [
        { ok: true, t: 'The scales start at different points and use different sized degrees. Their lines cross at exactly one temperature, and that’s it.', r: 'Yes. One crossing point, and the question sat right on it.' },
        { t: 'Below zero, every temperature scale agrees.', r: 'At −10 °C it’s 14 °F. They don’t agree.' },
        { t: 'Fahrenheit is only used in a few countries, so it doesn’t really matter.', r: 'Where it’s used doesn’t change the numbers. 20 °C is 68 °F everywhere.' },
      ],
      close: '−40 is the one temperature that reads the same on both scales.',
      absTol: 0.5,
    },
    {
      id: 'roundtrip',
      subject: 'Physics',
      title: 'The round trip',
      input: { sym: 'v', label: 'speed coming home', min: 3, max: 60, step: 1, orig: 15, unit: 'km/h' },
      problem: (v) => `Rina cycles to school at 15 km/h and rides home on the same road at <span class="var">${v} km/h</span>. What is her average speed for the whole trip?`,
      work: [
        () => 'Speed going: 15 km/h',
        (v) => `Speed coming home: ${v} km/h`,
        { lie: true, t: () => 'Average speed = the average of the two speeds.' },
        (v) => `(15 + ${v}) ÷ 2 = ${trim((15 + v) / 2, 1)} km/h`,
      ],
      answer: (v) => `${trim((15 + v) / 2, 1)} km/h`,
      truth: (v) => (2 * 15 * v) / (15 + v),
      method: (v) => (15 + v) / 2,
      showTruth: (v) => `${trim((2 * 15 * v) / (15 + v), 1)} km/h`,
      showMethod: (v) => `${trim((15 + v) / 2, 1)} km/h`,
      xText: (v) => `${v} km/h`,
      lieNote: 'Really?',
      hint: 'What if the ride home is very slow?',
      whyQ: 'Why did it work when both speeds were 15 km/h?',
      why: [
        { ok: true, t: 'Average speed is total distance ÷ total time. She spends longer on the slow leg, so it counts for more. With equal speeds the time splits evenly and the shortcut matches.', r: 'That’s it. Time, not distance, decides the weighting.' },
        { t: 'The speeds need converting to m/s before averaging.', r: 'Units don’t rescue it. The method is wrong in any unit.' },
        { t: 'The distance to school was never given, so no method could work.', r: 'The distance cancels out. Call it d: total trip 2d, total time d/15 + d/v.' },
      ],
      close: 'Only equal speeds make the plain average fair.',
    },
    {
      id: 'solution',
      subject: 'Chemistry',
      title: 'The salt solution',
      input: { sym: 'V', label: 'volume of the 30% solution', min: 20, max: 1000, step: 10, orig: 200, unit: 'mL' },
      problem: (V) => `Mix 200 mL of 10% salt solution with <span class="var">${V} mL</span> of 30% salt solution. What is the concentration of the mix?`,
      work: [
        () => 'First solution: 10% salt',
        () => 'Second solution: 30% salt',
        { lie: true, t: () => 'The mix lands halfway between the two.' },
        () => '(10 + 30) ÷ 2 = 20%',
      ],
      answer: () => '20%',
      truth: (V) => (200 * 10 + V * 30) / (200 + V),
      method: () => 20,
      showTruth: (V) => `${trim((200 * 10 + V * 30) / (200 + V), 1)}%`,
      showMethod: () => '20%',
      xText: (V) => `${V} mL`,
      lieNote: 'Always?',
      hint: 'Pour in a lot more, or a lot less.',
      whyQ: 'Why did it work with 200 mL of each?',
      why: [
        { ok: true, t: 'Each solution brings salt in proportion to how much you pour. Halfway is only right when both amounts are equal.', r: 'Right. Equal volumes quietly hid the weighting.' },
        { t: 'Percentages can never be averaged.', r: 'They can, as a weighted average. Equal amounts just means equal weights.' },
        { t: 'Salt never fully dissolves, so the real answer is always lower.', r: 'A real lab issue, but the method fails even with perfect mixing.' },
      ],
      close: 'A plain average is a weighted average where someone forgot the weights.',
    },
    {
      id: 'rainlog',
      subject: 'Statistics',
      title: 'The rain log',
      input: { sym: 'x', label: 'rainfall on day three', min: 5, max: 60, step: 1, orig: 7, unit: 'mm' },
      problem: (x) => `Rainfall over three days: 3 mm, 5 mm and <span class="var">${x} mm</span>. What is the median?`,
      work: [
        (x) => `In order: 3, 5, ${x}`,
        (x) => `Smallest is 3. Largest is ${x}.`,
        { lie: true, t: () => 'The median is halfway between the smallest and the largest.' },
        (x) => `(3 + ${x}) ÷ 2 = ${trim((3 + x) / 2, 1)} mm`,
      ],
      answer: (x) => `${trim((3 + x) / 2, 1)} mm`,
      truth: () => 5,
      method: (x) => (3 + x) / 2,
      showTruth: () => '5 mm',
      showMethod: (x) => `${trim((3 + x) / 2, 1)} mm`,
      xText: (x) => `${x} mm`,
      lieNote: 'Is it?',
      hint: 'What does one stormy day do?',
      whyQ: 'Why did it work for 3, 5 and 7?',
      why: [
        { ok: true, t: 'The median is the middle value once sorted, which is 5 here no matter what. Halfway between the ends only matched because 3, 5, 7 are evenly spaced.', r: 'Yes. Even spacing made two different ideas look the same.' },
        { t: 'Median and mean are the same thing.', r: 'Often not. For 3, 5, 60 the mean is 22.7 and the median is still 5.' },
        { t: 'With only three numbers, any method gives the median.', r: 'Three numbers is exactly where you just broke it.' },
      ],
      close: 'One storm day drags the halfway point. It never moves the median.',
    },
    {
      id: 'power',
      subject: 'Arithmetic',
      title: 'The power',
      input: { sym: 'n', label: 'power', min: 0, max: 8, step: 1, orig: 4, unit: '' },
      problem: (n) => `Work out <span class="var">2<sup>${n}</sup></span>.`,
      work: [
        (n) => `In 2<sup>${n}</sup>, the power is ${n}.`,
        { lie: true, t: () => 'A power means: multiply the power by itself, base times.' },
        (n) => `So: ${n} × ${n}`,
        (n) => `= ${n * n}`,
      ],
      answer: (n) => `${n * n}`,
      truth: (n) => 2 ** n,
      method: (n) => n * n,
      showTruth: (n) => `${2 ** n}`,
      showMethod: (n) => `${n * n}`,
      xText: (n) => `2${sup(n)}`,
      lieNote: 'Check this.',
      hint: 'It’s lucky in two places. Find a third that isn’t.',
      whyQ: 'Why did it work for 2⁴?',
      why: [
        { ok: true, t: '2⁴ means 2 × 2 × 2 × 2, the base multiplied power times. The working swapped the roles. 2⁴ and 4² both make 16 by coincidence.', r: 'Correct. Swapped roles, same number, pure luck.' },
        { t: 'Base and power can be swapped, the order never matters.', r: '2³ is 8, but 3² is 9.' },
        { t: 'Any method gives the same answer for small numbers.', r: '2³ already disagrees, and 3 is small.' },
      ],
      close: '2 and 4 are the only pair of different whole numbers where swapping base and power changes nothing.',
      tol: 0.001,
    },
    {
      id: 'loan',
      subject: 'Money',
      title: 'The loan',
      input: { sym: 't', label: 'years', min: 1, max: 15, step: 1, orig: 1, unit: 'yr' },
      problem: (t) => `You borrow 1,000 at 20% interest a year, added on each year. How much do you owe after <span class="var">${t} year${t === 1 ? '' : 's'}</span>?`,
      work: [
        () => 'Interest: 20% a year',
        (t) => `Time: ${t} year${t === 1 ? '' : 's'}`,
        { lie: true, t: () => 'Every year adds 20% of the original 1,000, so 200 a year.' },
        (t) => `1,000 + 200 × ${t} = ${money(1000 + 200 * t)}`,
      ],
      answer: (t) => money(1000 + 200 * t),
      truth: (t) => 1000 * 1.2 ** t,
      method: (t) => 1000 + 200 * t,
      showTruth: (t) => money(1000 * 1.2 ** t),
      showMethod: (t) => money(1000 + 200 * t),
      xText: (t) => `${t} yr`,
      lieNote: 'Every year?',
      hint: 'Wait a little longer before paying it back.',
      whyQ: 'Why did it work after 1 year?',
      why: [
        { ok: true, t: 'Each year’s 20% is charged on everything owed, old interest included. After one year there’s no old interest yet, so the two agree. After that the gap snowballs.', r: 'Right. Year one is the only year the shortcut is safe.' },
        { t: 'Lenders round the interest, so it evens out over time.', r: 'Rounding is a few coins. After 10 years the gap is over 3,000.' },
        { t: 'The method is fine, it just needs a higher rate.', r: 'No single rate bends a straight line into a curve.' },
      ],
      close: 'A method that is right for one year can be badly wrong for ten.',
    },
    {
      id: 'diagonals',
      subject: 'Geometry',
      title: 'The star',
      input: { sym: 'n', label: 'number of sides', min: 3, max: 14, step: 1, orig: 5, unit: '' },
      problem: (n) => `How many diagonals does a polygon with <span class="var">${n} sides</span> have?`,
      work: [
        (n) => `The shape has ${n} corners.`,
        () => 'A diagonal joins one corner to another corner.',
        { lie: true, t: () => 'So every corner gives the shape one diagonal.' },
        (n) => `${n} corners, so ${n} diagonals.`,
      ],
      answer: (n) => `${n}`,
      truth: (n) => (n * (n - 3)) / 2,
      method: (n) => n,
      showTruth: (n) => `${(n * (n - 3)) / 2} diagonals`,
      showMethod: (n) => `${n} diagonals`,
      xText: (n) => `${n} sides`,
      lieNote: 'One each?',
      hint: 'Draw a square in your head. Count.',
      whyQ: 'Why did it work for the pentagon?',
      why: [
        { ok: true, t: 'Each corner reaches every corner except itself and its two neighbours, so n − 3 diagonals per corner, and each one is counted from both ends. That’s n(n − 3)/2. For 5 sides, it comes out at exactly 5.', r: 'Right. The pentagon is where the real count happens to equal the number of corners.' },
        { t: 'Shapes with an odd number of sides have one diagonal per corner.', r: 'A heptagon has 7 sides and 14 diagonals.' },
        { t: 'It only goes wrong for shapes with curved sides.', r: 'A square has straight sides and 2 diagonals, not 4.' },
      ],
      close: 'The pentagon is the only polygon with as many diagonals as sides. Draw them and you get a star.',
      absTol: 0.1,
    },
    {
      id: 'dice',
      subject: 'Probability',
      title: 'The sixes',
      input: { sym: 'n', label: 'number of rolls', min: 1, max: 12, step: 1, orig: 1, unit: 'rolls' },
      problem: (n) => `You roll a fair die <span class="var">${n === 1 ? 'once' : n + ' times'}</span>. What is the chance of getting at least one six?`,
      work: [
        () => 'One roll has a 1 in 6 chance of a six.',
        (n) => `You get ${n} roll${n === 1 ? '' : 's'}.`,
        { lie: true, t: () => 'Each roll adds another 1/6 to the chance.' },
        (n) => `${n} × 1/6 = ${trim((n / 6) * 100, 1)}%`,
      ],
      answer: (n) => `${trim((n / 6) * 100, 1)}%`,
      truth: (n) => 100 * (1 - (5 / 6) ** n),
      method: (n) => (100 * n) / 6,
      showTruth: (n) => `${trim(100 * (1 - (5 / 6) ** n), 1)}%`,
      showMethod: (n) => `${trim((100 * n) / 6, 1)}%`,
      xText: (n) => `${n} roll${n === 1 ? '' : 's'}`,
      lieNote: 'Adds up?',
      hint: 'What would seven rolls give?',
      whyQ: 'Why did it work for one roll?',
      why: [
        { ok: true, t: 'Adding chances counts the overlap twice: two sixes in a row get counted as two separate wins. With one roll there is nothing to overlap. The safe way is 1 − (5/6)ⁿ, the chance of not missing every time.', r: 'Exactly. One roll is the only time there is no double counting.' },
        { t: 'Dice have no memory, so every roll really does add 1/6.', r: 'No memory is true. But adding gives 7 rolls a 117% chance, which can’t happen.' },
        { t: 'It works for any number of rolls up to six.', r: 'At two rolls the real chance is 30.6%, not 33.3%.' },
      ],
      close: 'By that rule six rolls would make a six certain. The real chance is about 67%.',
      absTol: 0.05,
    },
    {
      id: 'resistors',
      subject: 'Electricity',
      title: 'The two resistors',
      input: { sym: 'R', label: 'second resistor', min: 1, max: 40, step: 1, orig: 6, unit: 'Ω' },
      problem: (R) => `A 6 Ω resistor and a <span class="var">${R} Ω</span> resistor are wired side by side, in parallel. What is their combined resistance?`,
      work: [
        () => 'In parallel, the current has two paths to choose from.',
        () => 'Two paths make it easier for current to flow.',
        { lie: true, t: () => 'Two resistors in parallel always halve the resistance.' },
        () => '6 ÷ 2 = 3 Ω',
      ],
      answer: () => '3 Ω',
      truth: (R) => (6 * R) / (6 + R),
      method: () => 3,
      showTruth: (R) => `${trim((6 * R) / (6 + R), 2)} Ω`,
      showMethod: () => '3 Ω',
      xText: (R) => `${R} Ω`,
      lieNote: 'Always?',
      hint: 'Try a tiny second resistor.',
      whyQ: 'Why did it work with two 6 Ω resistors?',
      why: [
        { ok: true, t: 'The right rule is product over sum: 6 × R ÷ (6 + R). Two equal resistors split the current evenly, which is the one case where that comes out as exactly half.', r: 'Right. Matching resistors made the shortcut look like a rule.' },
        { t: 'Halving works, but you should halve the bigger resistor.', r: 'With 1 Ω and 6 Ω the answer is 0.86 Ω. Halving either one misses.' },
        { t: 'Parallel resistors just add up like series ones.', r: 'Adding gives a bigger number. Parallel always gives less than the smallest resistor.' },
      ],
      close: 'Two resistors halve the resistance only when they match.',
      absTol: 0.005,
    },
    {
      id: 'sale',
      subject: 'Percentages',
      title: 'The sale',
      input: { sym: 'p', label: 'price rise', min: 0, max: 100, step: 5, orig: 25, unit: '%' },
      problem: (p) => `A shirt costs 100. The price goes up by <span class="var">${p}%</span>, then the shop takes 20% off. What does it cost now?`,
      work: [
        (p) => `Up by ${p}%.`,
        () => 'Then down by 20%.',
        { lie: true, t: () => 'A rise and a cut cancel each other out, so the price ends where it started.' },
        () => 'Still 100.',
      ],
      answer: () => '100',
      truth: (p) => 100 * (1 + p / 100) * 0.8,
      method: () => 100,
      showTruth: (p) => trim(100 * (1 + p / 100) * 0.8, 2),
      showMethod: () => '100',
      xText: (p) => `${p}%`,
      lieNote: 'Do they?',
      hint: 'What if the price didn’t go up at all?',
      whyQ: 'Why did it work for a 25% rise?',
      why: [
        { ok: true, t: 'The 20% cut is taken from the new, higher price. Going up 25% makes 125, and 20% of 125 is exactly 25. Any other rise leaves the price somewhere else.', r: 'Yes. 25% up and 20% down are a matched pair, and only by coincidence.' },
        { t: 'Up 25% and down 20% are close enough to count as the same.', r: 'Close isn’t the same. Up 20% and down 20% leaves 96.' },
        { t: 'Shops round prices, so it always comes back to 100.', r: 'Rounding is pennies. Up 50%, down 20% gives 120.' },
      ],
      close: 'A cut is taken from a bigger number than the rise was. Up 25%, down 20% is the one pair that lands back home.',
      absTol: 0.005,
    },
    {
      id: 'calendar',
      subject: 'Computing',
      title: 'The calendar check',
      lanes: true,
      input: { sym: 'year', label: 'year', min: 1600, max: 2400, step: 1, orig: 2024, unit: '' },
      problem: (y) => `Write a rule for leap years. Is <span class="var">${y}</span> one?`,
      work: [
        () => 'We add a leap day to keep the calendar in step with the Sun.',
        { lie: true, t: () => 'Earth takes exactly 365¼ days to go around the Sun.' },
        () => '<code>leap = (year % 4 == 0)</code>',
        (y) => `${y} % 4 = ${y % 4}, so ${y % 4 === 0 ? 'leap year' : 'not a leap year'}`,
      ],
      answer: (y) => (y % 4 === 0 ? 'Leap year' : 'Not a leap year'),
      truth: (y) => (isLeap(y) ? 1 : 0),
      method: (y) => (y % 4 === 0 ? 1 : 0),
      showTruth: (y) => (isLeap(y) ? 'leap year' : 'not a leap year'),
      showMethod: (y) => (y % 4 === 0 ? 'leap year' : 'not a leap year'),
      xText: (y) => `${y}`,
      lieNote: 'Exactly?',
      hint: 'Try years that end in 00.',
      whyQ: 'Why did it work for 2024?',
      why: [
        { ok: true, t: 'A year is about 365.2422 days, a bit less than 365¼. A leap day every 4 years overshoots, so century years skip it unless they divide by 400. 2024 isn’t a century year.', r: 'Yes. The shortcut only fails 3 times every 400 years, which is why it survives so long.' },
        { t: 'The % 4 rule is right. The problem is only in old calendars.', r: '2100 won’t be a leap year either.' },
        { t: 'Leap years are picked each time by governments.', r: 'They follow a fixed rule: divisible by 4, except by 100, unless by 400.' },
      ],
      close: 'Popular spreadsheet software still counts 1900 as a leap year, a bug kept on purpose for compatibility.',
    },
  ];

  A.CASES.forEach((c, i) => {
    c.no = String(i + 1).padStart(2, '0');
  });
  A.caseById = (id) => A.CASES.find((c) => c.id === id) || (A.forged ? A.forged.cases().find((c) => c.id === id) : null);

  /* Shared logic */
  A.isBroken = (c, x) => {
    const t = c.truth(x), m = c.method(x);
    if (c.lanes) return t !== m;
    if (!isFinite(t) || !isFinite(m)) return false;
    const gap = Math.abs(t - m);
    if (c.absTol != null) return gap > c.absTol;
    return gap > (c.tol ?? 0.01) * Math.max(Math.abs(t), 1e-9);
  };
  A.gapRatio = (c, x) => {
    const t = c.truth(x), m = c.method(x);
    if (c.lanes) return t !== m ? 1 : 0;
    const scale = Math.max(Math.abs(t), Math.abs(m), 1e-9);
    const r = Math.min(1, Math.abs(t - m) / scale);
    return isFinite(r) ? r : 0;
  };
  A.fmtX = (c, x) => {
    const u = c.input.unit;
    return `${c.input.sym} = ${trim(x)}${u ? ' ' + u : ''}`;
  };
  A.stepText = (step, x) => (typeof step === 'function' ? step(x) : step.t(x));
})();
