/**
 * .what = walks every order in which the steps of a sock's wakes, their children, and the gates of runs may fall, and looks for an event that is left with a place free
 * .why = who wakes whom is spread over four processes. read by eye, that order had a lost wake three times over. a walk of all of them has no blind spot, within its size
 *
 * .note = one step here is one read or one write that others can see
 * .note = a step no other process can tell of, or change, is taken at once and alone (`isAlone`). its order against theirs makes no difference, so the walk skips those orders. a step that writes an event is one only where no one reads an event whose pair is locked
 */

const WORDS = ['room', 'event', 'ask'];
const widest = (words) =>
  WORDS[Math.max(...words.map((word) => WORDS.indexOf(word)))];

const isWaiter = (event) =>
  event.is === 'kept' && ['full:s', 'full:r', 'alive'].includes(event.why);

/** a sum so wide that it is never full, for the cases that are about the skill's own width */
const WIDE = 9;

/**
 * .what = one design: each switch is a rule of the blueprint, and can be put back to what it was
 */
const DESIGNS = {
  now: {},
  'why-before-lock': { whyBeforeLock: true },
  'run-waits-on-width': { runWaitsOnWidth: true },
  'no-last-look': { noLastLook: true },
  'one-last-look': { oneLastLook: true },
  'stop-with-no-run': { stopWithNoRun: true },
  'look-before-leave': { lookBeforeLeave: true },
  'sender-takes-name': { senderTakesName: true },
  'name-by-why': { nameByWhy: true },
  'keeps-old-why': { keepsOldWhy: true },
};

/** the places left: `s` in the skill's own width, `r` in its role's sum, which a run of another skill fills too */
const getFreeAt = (world, at) => {
  const runs = world.runs.filter((run) => ['run', 'late'].includes(run.pc));
  if (at === 's') return world.width - runs.filter((run) => !run.other).length;
  const midway = world.wakes
    .flatMap((wake) => wake.kids)
    .filter((kid) => kid.inSum);
  return world.sum - runs.length - midway.length;
};

const getFree = (world) =>
  Math.min(getFreeAt(world, 's'), getFreeAt(world, 'r'));

const getLeastAt = (world) =>
  getFreeAt(world, 'r') < getFreeAt(world, 's') ? 'r' : 's';

const isBlocked = (world, p) =>
  world.runs.some(
    (run) => run.old && run.p === p && ['run', 'freed'].includes(run.pc),
  );

const withName = (world, name) => {
  world.names = [...new Set([...world.names, name])].sort();
};

const withoutName = (world, name) => {
  world.names = world.names.filter((one) => one !== name);
};

/** the name an event waits by, where a run alone keeps it back */
const asRunName = (design, p) => (design.runWaitsOnWidth ? 'E@s' : `E.${p}`);

const isWidthName = (name) => name.startsWith('E@');

/** the names that ask for a wake now: the entry's own at a width with room, and one kept for a run that is over */
const isNameDue = (world, name) =>
  isWidthName(name)
    ? getFreeAt(world, name.slice(2)) > 0
    : !isBlocked(world, Number(name.slice(2)));

const asKid = (p, word) => ({
  p,
  word,
  pc: 'lock',
  had: [],
  ran: false,
  full: false,
  inSum: false,
  at: null,
});

const asWake = (round) => ({
  round,
  pc: 'names',
  at: 0,
  cand: [],
  room: 0,
  least: null,
  kids: [],
  ran: false,
  looks: 0,
});

/** each step a gate of a run may take next */
const getRunSteps = (world, design, i) => {
  const run = world.runs[i];
  const step = (name, act) => ({
    name: `run ${run.old ? 'old ' : ''}${run.p ?? (run.other ? 'of another skill' : 'of a peer')}: ${name}`,
    act: (next) => act(next, next.runs[i]),
  });
  const getSeen = (next) =>
    next.names.filter((name) => !run.other || name === 'E@r');
  if (design.lookBeforeLeave && run.pc === 'run')
    return [
      step('reads the names, its place kept', (next, self) => {
        self.seen = getSeen(next);
        self.pc = 'late';
      }),
    ];
  if (run.pc === 'run')
    return [
      step('lets go of its place', (_, self) => {
        self.pc = 'freed';
      }),
    ];
  if (run.pc === 'late')
    return [
      step('lets go, and is over', (_, self) => {
        self.pc = 'room';
      }),
    ];
  if (run.pc === 'freed')
    return [
      step('writes `over`', (_, self) => {
        self.pc = 'over';
      }),
    ];
  if (run.pc === 'over')
    return [
      step('reads the names', (next, self) => {
        self.seen = getSeen(next);
        self.pc = 'room';
      }),
    ];
  return [
    step('sends a line where one is due', (next, self) => {
      const due = self.seen.filter((name) => isNameDue(next, name));
      if (due.length) next.lines += 1;
      if (design.senderTakesName)
        due.forEach((name) => withoutName(next, name));
      next.runs.splice(i, 1);
    }),
  ];
};

/** each step one child of a wake may take next */
const getKidSteps = (world, design, w, k) => {
  const kid = world.wakes[w].kids[k];
  const pair = world.pairs[kid.p];
  const step = (name, act, isAlone = false) => ({
    name: `wake ${w}, pair ${kid.p}: ${name}`,
    isAlone,
    act: (next) =>
      act(next, next.wakes[w].kids[k], next.pairs[kid.p], next.wakes[w]),
  });
  const isEventUnread = !design.whyBeforeLock;
  const isOldRunGone = !world.runs.some((run) => run.old);
  const end = (self, wake) => {
    wake.kids.splice(k, 1);
    if (self.ran) wake.ran = true;
    const isPlaceSpare = !self.ran && !self.full;
    if (isPlaceSpare && wake.cand.length && !design.runWaitsOnWidth)
      wake.kids.push(asKid(wake.cand.shift(), wake.round));
  };
  const picked = pair.events.flatMap((event, e) => {
    if (event.is !== 'kept' || kid.had.includes(e)) return [];
    return kid.word === 'room' && !isWaiter(event) ? [] : [e];
  });
  const start = (next, self) => {
    next.runs.push({ p: self.p, pc: 'run' });
    self.pc = 'wait';
  };
  const meetFull = (self, at) => {
    self.at = at;
    self.pc = 'name';
  };
  if (kid.pc === 'lock' || kid.pc === 'retry')
    return [
      step('tries the lock', (_, self, its, wake) => {
        if (!its.lock) {
          its.lock = true;
          self.pc = 'marks';
          return;
        }
        if (self.pc === 'lock') self.pc = 'mark';
        else end(self, wake);
      }),
    ];
  if (kid.pc === 'mark')
    return [
      step('leaves its mark', (_, self, its) => {
        its.marks = [...new Set([...its.marks, self.word])].sort();
        self.pc = 'retry';
      }),
    ];
  if (kid.pc === 'marks')
    return [
      step('takes the marks away', (_, self, its) => {
        const own = self.again ? [] : [self.word];
        self.word = widest([...own, ...its.marks, 'room']);
        if (its.marks.includes('ask')) self.had = [];
        its.marks = [];
        self.pc = 'pick';
      }),
    ];
  if (kid.pc === 'pick' && !picked.length)
    return [
      step('has naught to run', (_, self) => {
        self.pc = 'unlock';
      }),
    ];
  if (kid.pc === 'pick' && pair.isOut)
    return [
      step('finds its entry out of view, and writes that', (_, self, its) => {
        picked.forEach((e) => {
          its.events[e].why = 'unseen';
        });
        self.pc = 'unlock';
      }),
    ];
  if (kid.pc === 'pick' && isBlocked(world, kid.p))
    return [
      step('finds a run of its own alive', (_, self) => {
        self.pc = 'nameRun';
      }),
    ];
  if (kid.pc === 'nameRun')
    return [
      step('leaves a name for that run', (next, self) => {
        withName(next, asRunName(design, self.p));
        self.pc = 'whyAlive';
      }),
    ];
  if (kid.pc === 'pick')
    return [
      step('finds no run of its own alive', (_, self) => {
        self.pc = 'try';
        self.at = null;
      }, isOldRunGone && !world.outs),
    ];
  if (kid.pc === 'whyAlive' || kid.pc === 'whyFull')
    return [
      step('writes why', (_, self, its) => {
        const isFull = self.pc === 'whyFull';
        picked.forEach((e) => {
          its.events[e].why = isFull ? `full:${self.at}` : 'alive';
        });
        if (isFull) self.full = true;
        self.pc = 'unlock';
      }, isEventUnread),
    ];
  if (kid.pc === 'try')
    return [
      step('tries for a place in the sum', (next, self) => {
        if (getFreeAt(next, 'r') < 1) {
          meetFull(self, 'r');
          return;
        }
        self.inSum = true;
        self.pc = 'trySkill';
      }, world.sum === WIDE),
    ];
  if (kid.pc === 'trySkill')
    return [
      step('tries for a place in its own width', (next, self) => {
        if (getFreeAt(next, 's') > 0) {
          self.inSum = false;
          start(next, self);
          return;
        }
        self.pc = 'back';
      }),
    ];
  if (kid.pc === 'back')
    return [
      step('lets go of its place in the sum', (_, self) => {
        self.inSum = false;
        self.pc = 'backLook';
      }, world.sum === WIDE),
    ];
  if (kid.pc === 'backLook')
    return [
      step('looks for names at the sum', (next, self) => {
        if (next.names.includes('E@r') && isNameDue(next, 'E@r'))
          next.lines += 1;
        meetFull(self, 's');
      }, world.sum === WIDE),
    ];
  if (kid.pc === 'name')
    return [
      step(`leaves its entry's name at ${kid.at}`, (next, self) => {
        withName(next, `E@${self.at}`);
        self.pc = 'whyFull';
      }),
    ];
  if (kid.pc === 'wait') {
    const isAlive = world.runs.some((run) => !run.old && run.p === kid.p);
    if (isAlive) return [];
    return [
      step('reads that its run ended well', (_, self, its) => {
        its.events[picked[0]].is = 'ran';
        self.had = [...self.had, picked[0]];
        self.ran = true;
        self.pc = 'pick';
      }, isEventUnread),
    ];
  }
  if (kid.pc === 'unlock')
    return [
      step('lets go of the lock', (_, self, its) => {
        its.lock = false;
        self.pc = 'after';
      }),
    ];
  return [
    step('looks for marks', (_, self, its, wake) => {
      if (!its.marks.length || its.lock) {
        end(self, wake);
        return;
      }
      its.lock = true;
      self.again = true;
      self.pc = 'marks';
    }),
  ];
};

/** each step a wake itself may take next */
const getWakeSteps = (world, design, w) => {
  const wake = world.wakes[w];
  const step = (name, act, isAlone = false) => ({
    name: `wake ${w}, ${wake.round}: ${name}`,
    isAlone,
    act: (next) => act(next, next.wakes[w]),
  });
  const kidSteps = wake.kids.flatMap((_, k) =>
    getKidSteps(world, design, w, k),
  );
  if (wake.pc === 'names')
    return [
      step('takes the names away', (next, self) => {
        next.names = next.names.filter(
          (name) => !isWidthName(name) && !isNameDue(next, name),
        );
        self.at = 0;
        self.cand = [];
        self.room = 0;
        self.least = null;
        self.ran = false;
        self.pc = 'scan';
      }),
    ];
  const isScan = wake.pc === 'scan' || wake.pc === 'rescan';
  if (isScan && wake.at === world.pairs.length)
    return [
      step('has looked at each pair', (next, self) => {
        self.pc = self.cand.length ? 'count' : 'kids';
        if (!design.nameByWhy) return;
        self.cand.forEach((p) =>
          next.pairs[p].events
            .filter((event) => isWaiter(event) && event.why !== 'alive')
            .forEach((event) => withName(next, `E@${event.why.slice(5)}`)),
        );
      }, !design.nameByWhy),
    ];
  if (isScan)
    return [
      step(`looks at pair ${wake.at}`, (next, self) => {
        const p = self.at;
        const pair = next.pairs[p];
        const owed = pair.events.filter((event) => event.is === 'kept');
        const waits = owed.filter(isWaiter);
        const isOdd = self.round === 'room' ? !waits.length : !owed.length;
        const isSkipped = design.whyBeforeLock && isOdd;
        if (!isSkipped && pair.lock && self.pc === 'scan') {
          self.pc = 'mark';
          return;
        }
        self.at += 1;
        self.pc = 'scan';
        if (pair.lock || isOdd) return;
        if (self.round !== 'room' && waits.length !== owed.length) {
          self.kids.push(asKid(p, self.round));
          return;
        }
        if (pair.isOut) {
          if (design.keepsOldWhy) return;
          waits.forEach((event) => {
            event.why = 'unseen';
          });
          return;
        }
        if (!design.runWaitsOnWidth && isBlocked(next, p)) {
          waits.forEach((event) => {
            event.why = 'alive';
          });
          withName(next, asRunName(design, p));
          return;
        }
        self.cand.push(p);
      }),
    ];
  if (wake.pc === 'mark')
    return [
      step(`leaves its mark on pair ${wake.at}`, (next, self) => {
        const pair = next.pairs[self.at];
        pair.marks = [...new Set([...pair.marks, self.round])].sort();
        self.pc = 'rescan';
      }),
    ];
  if (wake.pc === 'count')
    return [
      ...kidSteps,
      step('counts the room', (next, self) => {
        const room = Math.max(0, getFree(next));
        self.room = room;
        self.least = room < self.cand.length ? getLeastAt(next) : null;
        self.pc = 'begin';
      }),
    ];
  if (wake.pc === 'begin')
    return [
      ...kidSteps,
      step('leaves a name where it is short, and starts as many', (next, self) => {
        if (self.least && !design.nameByWhy)
          withName(next, `E@${self.least}`);
        self.cand
          .splice(0, self.room)
          .forEach((p) => self.kids.push(asKid(p, self.round)));
        self.pc = 'kids';
      }),
    ];
  if (wake.kids.length) return kidSteps;
  return [
    step('looks once more, as it ends', (next, self) => {
      const isDue = next.names.some((name) => isNameDue(next, name));
      const isStop =
        design.noLastLook ||
        (design.oneLastLook && self.looks > 0) ||
        (design.stopWithNoRun && self.looks > 0 && !self.ran);
      if (!isDue || isStop) {
        next.wakes.splice(w, 1);
        return;
      }
      self.looks = 1;
      self.round = 'room';
      self.pc = 'names';
    }),
  ];
};

/** each step the world may take next */
const getSteps = (world, design) => {
  const steps = [
    ...world.runs.flatMap((_, i) => getRunSteps(world, design, i)),
    ...world.wakes.flatMap((_, w) => getWakeSteps(world, design, w)),
  ];
  const isHeard = world.wakes.length < world.connections;
  if (world.lines && isHeard)
    steps.push({
      name: 'a `room` line is heard',
      act: (next) => {
        next.lines -= 1;
        next.wakes.push(asWake('room'));
      },
    });
  if (world.lines && !isHeard)
    steps.push({
      name: 'a `room` line is lost, the sock full for its whole span',
      act: (next) => {
        next.lines -= 1;
      },
    });
  if (isHeard)
    world.senders.forEach((p, i) =>
      steps.push({
        name: `an event is set for pair ${p}`,
        act: (next) => {
          next.senders.splice(i, 1);
          next.pairs[p].events.push({ is: 'kept', why: null });
          next.wakes.push(asWake('event'));
        },
      }),
    );
  if (world.peers && getFree(world) > 0)
    steps.push({
      name: 'a peer takes a place',
      act: (next) => {
        next.peers -= 1;
        next.runs.push({ p: null, pc: 'run' });
      },
    });
  if (world.others && getFreeAt(world, 'r') > 0)
    steps.push({
      name: 'a hook of another skill takes a place in the sum',
      act: (next) => {
        next.others -= 1;
        next.runs.push({ p: null, pc: 'run', other: true });
      },
    });
  if (world.outs && !world.pairs[0].isOut)
    steps.push({
      name: 'the entry of pair 0 goes out of view',
      act: (next) => {
        next.outs -= 1;
        next.pairs[0].isOut = true;
      },
    });
  if (world.pairs[0].isOut)
    steps.push({
      name: 'the entry of pair 0 is back in view',
      act: (next) => {
        next.pairs[0].isOut = false;
      },
    });
  const alone = steps.find((step) => step.isAlone);
  return alone ? [alone] : steps;
};

const asKey = (world) => {
  const asSorted = (list) => list.map((one) => JSON.stringify(one)).sort();
  return JSON.stringify({
    ...world,
    runs: asSorted(world.runs),
    wakes: asSorted(world.wakes),
    senders: [...world.senders].sort(),
  });
};

/**
 * .what = one case, walked whole
 * .note = a loop back onto the way that led there is a wake that never ends
 * .note = one whose entry was out of view, and that says so, isn't a fault: a stop tells of it, with the init that serves it
 */
const walk = (world, design, most) => {
  const seen = new Map();
  const first = asKey(world);
  const path = [{ world, key: first, steps: getSteps(world, design), at: 0 }];
  seen.set(first, 'open');
  const asFound = (fault, last) => ({
    fault,
    last,
    trace: path
      .filter((one) => one.at > 0)
      .map((one) => one.steps[one.at - 1].name),
    count: seen.size,
  });
  while (path.length) {
    const top = path[path.length - 1];
    const isLeft = top.world.pairs.some((pair) =>
      pair.events.some(
        (event) => event.is === 'kept' && event.why !== 'unseen',
      ),
    );
    if (!top.steps.length && isLeft)
      return asFound('an event is left, and no one will look', top.world);
    if (top.at >= top.steps.length) {
      seen.set(top.key, 'done');
      path.pop();
      continue;
    }
    const next = structuredClone(top.world);
    top.steps[top.at].act(next);
    top.at += 1;
    const key = asKey(next);
    if (seen.get(key) === 'open') return asFound('a loop that never ends', next);
    if (seen.has(key)) continue;
    if (seen.size >= most)
      return { fault: null, isCut: true, count: seen.size };
    seen.set(key, 'open');
    path.push({ world: next, key, steps: getSteps(next, design), at: 0 });
  }
  return { fault: null, count: seen.size };
};

const asWorld = ({
  width,
  sum = WIDE,
  connections,
  senders,
  pairs,
  runs,
  peers = 0,
  others = 0,
  outs = 0,
}) => ({
  outs,
  width,
  sum,
  connections,
  senders,
  peers,
  others,
  pairs: Array.from({ length: pairs }, () => ({
    lock: false,
    marks: [],
    events: [],
  })),
  runs: runs.map((run) => ({ pc: 'run', ...run })),
  wakes: [],
  names: [],
  lines: 0,
});

const PEER = { p: null };
const CASES = {
  'one pair, one event, a full width of 1': {
    width: 1,
    connections: 9,
    senders: [0],
    pairs: 1,
    runs: [PEER],
  },
  'a sock of one connection, a hook that takes the place': {
    width: 1,
    connections: 1,
    senders: [0],
    pairs: 1,
    runs: [PEER],
    peers: 1,
  },
  'an old run of its own, a width of 1': {
    width: 1,
    connections: 9,
    senders: [0],
    pairs: 1,
    runs: [{ p: 0, old: true }],
  },
  'a sock of one connection, two pairs': {
    width: 1,
    connections: 1,
    senders: [0, 1],
    pairs: 2,
    runs: [PEER],
  },
  'a sock of one connection, two events, a hook': {
    width: 1,
    connections: 1,
    senders: [0, 0],
    pairs: 1,
    runs: [PEER],
    peers: 1,
  },
  'a hook that takes the place that frees': {
    width: 1,
    connections: 9,
    senders: [0],
    pairs: 1,
    runs: [PEER],
    peers: 1,
  },
  'a sum of 2 over a width of 1, a peer, two hooks of another skill': {
    width: 1,
    sum: 2,
    connections: 2,
    senders: [0],
    pairs: 1,
    runs: [PEER],
    others: 2,
  },
  'a sum of 1, two pairs, a hook of another skill, one connection': {
    width: 2,
    sum: 1,
    connections: 1,
    senders: [0, 1],
    pairs: 2,
    runs: [PEER],
    others: 1,
  },
  'an entry that goes out of view and is back, a full width of 1': {
    width: 1,
    connections: 2,
    senders: [0],
    pairs: 1,
    runs: [PEER],
    outs: 1,
  },
  'two pairs, one out of view and back, one connection': {
    width: 1,
    connections: 1,
    senders: [0, 1],
    pairs: 2,
    runs: [PEER],
    outs: 1,
  },
  'one pair, two events, a full width of 1': {
    width: 1,
    connections: 2,
    senders: [0, 0],
    pairs: 1,
    runs: [PEER],
  },
  'two pairs, a full width of 1': {
    width: 1,
    connections: 2,
    senders: [0, 1],
    pairs: 2,
    runs: [PEER],
  },
  'an old run of pair 0, a peer, a width of 2': {
    width: 2,
    connections: 2,
    senders: [0, 1],
    pairs: 2,
    runs: [{ p: 0, old: true }, PEER],
  },
  'two pairs, a full width of 2, two peers': {
    width: 2,
    connections: 2,
    senders: [0, 1],
    pairs: 2,
    runs: [PEER, PEER],
  },
};

const args = process.argv.slice(2);
const asArg = (name, otherwise) => {
  const at = args.indexOf(name);
  return at < 0 ? otherwise : args[at + 1];
};
const most = Number(asArg('--most', '400000'));
const only = asArg('--design', null);
const isTold = args.includes('--trace');

const names = only ? [only] : Object.keys(DESIGNS);
if (names.some((name) => !DESIGNS[name])) {
  console.error('✋ ConstraintError: no such design');
  console.error(`   └─ one of ${Object.keys(DESIGNS).join(' · ')}`);
  process.exit(2);
}

const faulty = names.filter((name) => {
  console.log(`\n🔭 ${name}`);
  let faults = 0;
  Object.entries(CASES).forEach(([title, spec]) => {
    if (faults && name !== 'now') return;
    const found = walk(asWorld(spec), DESIGNS[name], most);
    if (found.fault) faults += 1;
    const clean = found.isCut ? 'none left, cut short' : 'none left, each order walked';
    console.log(
      `   ├─ ${title} = ${found.fault ?? clean} · ${found.count} moments`,
    );
    if (!found.fault || !isTold) return;
    found.trace.forEach((line) => console.log(`   │  ${line}`));
    console.log(`   │  ${JSON.stringify(found.last)}`);
  });
  const isDesignNow = name === 'now';
  const verdict = faults ? 'an event may be left' : 'none is left';
  console.log(
    `   └─ ${isDesignNow ? 'the design' : 'with that rule put back'} = ${verdict}`,
  );
  return isDesignNow ? faults > 0 : faults === 0;
});
process.exit(faulty.length ? 1 : 0);
