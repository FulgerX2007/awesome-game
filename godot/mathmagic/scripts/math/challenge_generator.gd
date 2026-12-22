class_name ChallengeGenerator
extends RefCounted
## Builds valid MathChallenges for a skill and a difficulty. Static and seeded, so tests can pin it down.
## Every number range lives in LEVELS; level scripts never contain questions, only a skill and a difficulty window.

const MAX_DIFFICULTY := 5
const SKILLS := ["add", "sub", "missing", "mul", "factor"]

## Per difficulty: the largest number in the question (the sum, the start of a subtraction or the target of a
## missing addend), the smallest operand, and how many answer buttons. 1-2 stay within five and ten so the
## countable stones fit in one or two rows; 4-5 cross ten.
const LEVELS := {
	1: {max_total = 5, min_operand = 1, choices = 3},
	2: {max_total = 10, min_operand = 1, choices = 3},
	3: {max_total = 12, min_operand = 2, choices = 3},
	4: {max_total = 16, min_operand = 2, choices = 4},
	5: {max_total = 20, min_operand = 3, choices = 4},
}


## The same for equal groups ("mul" and "factor"): how many groups, how big a group may be, how many buttons.
## A group is never more than five and a product never more than 45, so every question fits the dialog (columns
## of up to five stones), the pedestals in front of a gate and a bridge. 1 is the tables of 2 and 3 up to three
## groups; 2 brings fives; 3 all of 2-5; 4 one more group; 5 the long tables of 2 and 5.
const MUL_LEVELS := {
	1: {groups = [2, 3], sizes = [2, 3], choices = 3},
	2: {groups = [2, 5], sizes = [2, 5], choices = 3},
	3: {groups = [2, 5], sizes = [2, 3, 4, 5], choices = 3},
	4: {groups = [2, 6], sizes = [2, 3, 4, 5], choices = 4},
	5: {groups = [2, 9], sizes = [2, 5], choices = 4},
}


static func range_for(difficulty: int) -> Dictionary:
	return LEVELS[clampi(difficulty, 1, MAX_DIFFICULTY)]


static func mul_range_for(difficulty: int) -> Dictionary:
	return MUL_LEVELS[clampi(difficulty, 1, MAX_DIFFICULTY)]


static func is_groups(skill: String) -> bool:
	return skill == "mul" or skill == "factor"


## How many answer buttons a question of this skill and difficulty has.
static func choices_for(skill: String, difficulty: int) -> int:
	return (mul_range_for(difficulty) if is_groups(skill) else range_for(difficulty)).choices


## The largest product a "mul" or "factor" question can have at this difficulty.
static func mul_max_total(difficulty: int) -> int:
	var r := mul_range_for(difficulty)
	return int(r.groups[1]) * int(r.sizes.max())


## skill: "add", "sub", "missing", "mul" or "factor". options:
##   max_unknown: int - the answer may not exceed this (a bridge cannot ask for more stones than the pouch holds)
##   min_total:   int - the question's largest number is at least this (not for "mul" and "factor")
##   max_groups:  int - "mul" and "factor" only: no more groups than this (pedestals in front of a gate, batteries)
static func generate(skill: String, difficulty: int, rng: RandomNumberGenerator, options := {}) -> MathChallenge:
	var d := clampi(difficulty, 1, MAX_DIFFICULTY)
	if is_groups(skill):
		return _generate_groups(skill, d, rng, options)
	var r := range_for(d)
	var max_total: int = r.max_total
	var lo: int = r.min_operand
	var max_unknown: int = maxi(1, options.get("max_unknown", max_total))
	var min_total: int = clampi(options.get("min_total", maxi(2 * lo, int(max_total * 0.4))), 2 * lo, max_total)
	var c := MathChallenge.new()
	c.difficulty = d
	c.skill = skill
	c.visual = true
	match skill:
		"sub":
			c.op = MathChallenge.Op.SUB
			c.a = rng.randi_range(maxi(min_total, lo + 1), max_total)
			c.b = rng.randi_range(lo, c.a - 1)  # what is left is at least one
			if c.a - c.b > max_unknown:
				c.b = c.a - max_unknown
			c.answer = c.a - c.b
			c.total = c.a
		"missing":
			c.op = MathChallenge.Op.MISSING
			c.total = rng.randi_range(min_total, max_total)
			var hi := mini(c.total - lo, max_unknown)
			c.b = rng.randi_range(mini(lo, hi), hi)
			c.a = c.total - c.b
			c.answer = c.b
		_:
			c.op = MathChallenge.Op.ADD
			c.skill = "add"
			c.total = rng.randi_range(min_total, max_total)
			c.a = rng.randi_range(lo, c.total - lo)
			c.b = c.total - c.a
			c.answer = c.total
	c.choices = make_choices(c, r.choices, rng)
	return c


## Equal groups: every pair (groups, size) the difficulty and the caps allow, one of them at random. When the caps
## leave nothing (a bridge that may ask for three stones at most), the smallest question there is: 2 × 2.
static func _generate_groups(skill: String, d: int, rng: RandomNumberGenerator, options: Dictionary) -> MathChallenge:
	var r := mul_range_for(d)
	var factor := skill == "factor"
	var max_unknown: int = options.get("max_unknown", 1 << 30)
	var max_groups: int = options.get("max_groups", 1 << 30)
	var pairs := []
	for a in range(int(r.groups[0]), int(r.groups[1]) + 1):
		for b in r.sizes:
			if a <= max_groups and (a if factor else a * int(b)) <= max_unknown:
				pairs.append([a, int(b)])
	var pick: Array = pairs[rng.randi_range(0, pairs.size() - 1)] if not pairs.is_empty() else [2, 2]
	var c := MathChallenge.new()
	c.difficulty = d
	c.skill = skill
	c.visual = true
	c.op = MathChallenge.Op.FACTOR if factor else MathChallenge.Op.MUL
	c.a = pick[0]
	c.b = pick[1]
	c.total = c.a * c.b
	c.answer = c.a if factor else c.total
	c.choices = make_choices(c, r.choices, rng)
	return c


## The answer plus near misses a child would really pick: one off, two off, and the typical slips
## (adding instead of subtracting, giving the total instead of the missing part; for equal groups one group too
## many or too few, adding instead of multiplying, giving the group size). Distinct, never negative.
static func make_choices(c: MathChallenge, count: int, rng: RandomNumberGenerator) -> Array[int]:
	var pool: Array[int] = []
	var slips: Array[int] = []
	match c.op:
		MathChallenge.Op.SUB:
			slips = [c.answer + 1, c.answer - 1, c.a + c.b, c.b]
		MathChallenge.Op.MISSING:
			slips = [c.answer + 1, c.answer - 1, c.total, c.a]
		MathChallenge.Op.MUL:
			slips = [c.total + c.b, c.total - c.b, c.a + c.b, c.answer + 1, c.answer - 1]
		MathChallenge.Op.FACTOR:
			slips = [c.a + 1, c.a - 1, c.b, c.total]
		_:
			slips = [c.answer + 1, c.answer - 1, c.a]
	slips.append_array([c.answer + 2, c.answer - 2, c.answer + 3, c.answer - 3])
	for v in slips:
		if v >= 0 and v != c.answer and not pool.has(v):
			pool.append(v)
	var near: Array[int] = pool.slice(0, 2)       # the two closest stay; the rest is shuffled for variety
	var far: Array[int] = pool.slice(2)
	_shuffle(far, rng)
	var out: Array[int] = [c.answer]
	for v in near + far:
		if out.size() >= count:
			break
		out.append(v)
	var extra := c.answer + 4
	while out.size() < count:  # tiny numbers can run out of slips
		if not out.has(extra):
			out.append(extra)
		extra += 1
	_shuffle(out, rng)
	return out


static func _shuffle(arr: Array, rng: RandomNumberGenerator) -> void:
	for i in range(arr.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var t = arr[i]
		arr[i] = arr[j]
		arr[j] = t
