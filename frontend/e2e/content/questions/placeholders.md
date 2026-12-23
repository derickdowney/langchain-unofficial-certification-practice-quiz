The end-to-end tests' own copy of the placeholder questions. Phase 8 doesn't change it.

# Placeholder Course A

## Module 1

### Topic One

Q: What color is a clear daytime sky?
W: Green
A: Blue
W: Red
W: Purple
E: Air scatters blue light more than the other colors, so the sky looks blue from every side.
id: placeholder-sky-color
section: build
source: [The sky](https://example.com/sky)

Q: Select all the even numbers.
A: 2
W: 3
A: 4
W: 7
W: 9
E: An even number leaves nothing over when it's divided by 2. That's true for 2 and for 4.
id: placeholder-even-numbers
type: multiple_select
section: test
tags: placeholder-numbers
source: [Even numbers](https://example.com/even-numbers)

### Topic Two

#### Subtopic Alpha

Q: What does this print?

```python
print(2 + 3)
```

W: `23`
W: `2 + 3`
A: `5`
W: It raises an error
E: `print` shows the *result* of `2 + 3`, and not the text between its parentheses.
id: placeholder-python-print
section: build
tags: placeholder-code, placeholder-numbers
source: [Python: print](https://example.com/print)
source: [Python: numbers](https://example.com/numbers)

Q: Water is wet.
A: True
E: Whatever touches water gets wet, and most of all water itself.
id: placeholder-water-is-wet
section: deploy
source: [Water](https://example.com/water)

#### Subtopic Beta

Q: Which of these creates a Python dictionary?
W: `["a", 1]`
W: `("a", 1)`
W: `"a: 1"`
A: `{"a": 1}`
E: Braces with a colon between a key and its value make a dictionary. `["a", 1]` is a list, and `("a", 1)` is a tuple.
id: placeholder-python-dict
section: deploy
tags: placeholder-code
source: [Python: dictionaries](https://example.com/dictionaries)

Q: Which of these is **NOT** a fruit?
W: Apple
W: Banana
W: Cherry
A: Carrot
E: A carrot is a root. The others grow on trees and hold seeds.
id: placeholder-not-a-fruit
section: monitor
source: [Carrots](https://example.com/carrots)

## Module 2

### Topic Three

Q: Select all the numbers greater than 10.
W: 3
W: 7
W: 9
A: 12
E: Only 12 is more than 10.
id: placeholder-greater-than-ten
type: multiple_select
section: test
tags: placeholder-numbers
source: [Numbers](https://example.com/greater-than)

Q: Sam is getting ready for a picnic and goes to the market in the morning. The fruit stand has just opened, and Sam buys **10 apples**, puts them in a basket and walks home.

During the day, the basket gets lighter:

- Sam eats **2 apples** for lunch.
- Sam gives **3 apples** to a neighbor.
- Nobody else takes any.

In the evening, Sam looks in the basket and counts what is there. No apples were added after the trip to the market.

How many apples are left?

W: 3
A: 5
W: 10
W: 15
E: Take away what left the basket:

- 10 − 2 = 8 after lunch
- 8 − 3 = 5 after the neighbor

Nobody took any others.
id: placeholder-apples-left
section: build
tags: placeholder-numbers
source: [Taking away](https://example.com/taking-away)

# Placeholder Course B

## Module 1

### Topic Four

Q: The sun is cold.
A: False
E: The sun's surface has more than 5,000 °C.
id: placeholder-sun-is-cold
section: deploy
source: [The sun](https://example.com/sun)

Q: Select all the weekend days.
W: Monday
A: Saturday
W: Wednesday
W: Friday
A: Sunday
E: In most countries, the weekend is Saturday and Sunday. In code, that could be `is_weekend_in_most_countries_of_the_world(day)`.
id: placeholder-weekend-days
type: multiple_select
section: monitor
source: [The week](https://example.com/week)
