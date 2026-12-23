# Darwing

**Survival of the flattest.** Forty sheets of paper get thrown down a hall. The ones that fly best have children. Forty generations later you print the winner, fold it, and throw it down a real one.

![Forty paper gliders evolving until they cross the hall](demo.gif)

**[Try it](https://ayazai.github.io/darwing/)**, or download `index.html` and open it. It is one file with no server, no account and no API key.

> **Nobody has flown one yet.** Every distance here comes from a simulator. If you fold one, please open an issue with how far it went, good or bad.

## What evolution came up with

Nobody told it what a plane looks like. The first generation is random scraps with almost nothing folded at the front, and it falls out of the air. Over eight separate runs of 40 generations:

- A typical clumsy throw went from 1 to 2 m to about 9 to 10 m.
- **All eight runs invented rolling up the nose**, five to eight layers thick. Unroll it and the same glider manages less than 1 m.
- **Seven of the eight invented turned-up wing tips.** Fold those flat again and the glider drops to between 2 and 3.5 m. The eighth run bent the whole wing into a shallow V instead.

Switch the goal to "Longest in the air" and you get different animals.

## Folding one

Press **Print it**. You get two pages: the pattern at real size, and the folding steps drawn from your own glider. It fits both A4 and US Letter, on ordinary 80 gsm paper. Print at 100%, not "fit to page"; there is a 50 mm line to check with a ruler. You also need scissors and one bit of tape.

If it dives, bend the back edge up a little. If it bobs and stalls, bend it down a little.

## How it works

There is no neural network here. It is a genetic algorithm and some physics.

**The glider** is 16 numbers: span, sweep, body depth, wing tips, how the nose strip is rolled, and seven points along the back edge. Every combination is trimmed until it can be cut from one sheet. The simulator weighs the same paper you cut, to within 4%.

**The air** comes from real measurements. Li, Goodwill, Wang and Ristroph measured lift, drag and centre of pressure on thin plates, then threw paper wings with the weight moved forward step by step. [Their paper](https://www.cambridge.org/core/journals/journal-of-fluid-mechanics/article/centre-of-mass-location-flight-modes-stability-and-dynamic-modelling-of-gliders/D4983A693B836A364D19C95B4D5FFC3B) publishes the curves. Darwing applies them to each narrow strip of wing, moving and turning freely in 3D.

`node test/plates.js` repeats their experiment. As the weight moves forward, the simulated wing tumbles, flutters, bounds, glides and then dives, the same five behaviours in the same order.

**The throws** are bad on purpose. Each glider gets four, with a random speed, angle and lean, one wing slightly twisted, and the balance point a few percent off. Half of its score is its worst throw, because a design that only works when folded by a robot is no use to you.

## Where it is probably wrong

- The simulated wing starts gliding with less nose weight than real ones do, so it forgives tail-heavy gliders too easily. Real ones may bob up and down.
- Real glide ratios are likely worse. The simulator reaches 5 or 6 to 1 for flat wings; the paper above measured about 3 to 4, on thicker plates in water.
- The paper is perfectly stiff. Yours isn't, and long thin wings will flex.
- Wing shape corrections (Schrenk's rule, a short-wing factor, skin friction) are textbook estimates, not measurements of these shapes.

## Run and change it

```
node build.js          # glue src/ into index.html
node test/plates.js    # does it fly like the paper wings in the study?
node test/sheet.js     # do 2,000 random gliders fit on one sheet?
```

`src/plane.js` is the paper, `src/flight.js` the air, `src/evolve.js` the breeding, `src/draw.js` and `src/page.js` everything you see.

## Others worth knowing

[Pteromys](https://www.research.autodesk.com/publications/pteromys-interactive-design-and-optimization-of-free-formed-free-flight-model-airplanes/) (2014) learned its flight model from filmed throws, lets you draw a glider of any shape, and sets the wings so that it flies. It outputs blueprints for cutting foam board. [featherware/glider](https://github.com/featherware/glider) evolves hang-glider shapes in MuJoCo.

## License

MIT. The typefaces are Sofia Sans and Sofia Sans Extra Condensed, under the [Open Font License](font/OFL.txt).
