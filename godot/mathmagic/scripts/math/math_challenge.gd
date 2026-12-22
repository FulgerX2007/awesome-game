class_name MathChallenge
extends RefCounted
## One math question as plain data. Puzzles, the dialog and the boss all read this; nothing here touches a scene.
##   ADD:     a + b = ?
##   SUB:     a - b = ?
##   MISSING: a + ? = total   (how many more do we need?)
##   MUL:     a × b = ?       (a equal groups of b: how many in all?)
##   FACTOR:  ? × b = total   (how many groups of b make the total?)

enum Op { ADD, SUB, MISSING, MUL, FACTOR }

var op: Op = Op.ADD
var a := 0                     # for MUL and FACTOR the number of groups; for FACTOR it is the unknown
var b := 0                     # for MISSING this is the unknown, so b == answer; for MUL and FACTOR the group size
var total := 0                 # a + b for ADD and MISSING, a for SUB, a × b for MUL and FACTOR
var answer := 0
var choices: Array[int] = []   # distinct, shuffled, contains answer
var difficulty := 1            # 1..ChallengeGenerator.MAX_DIFFICULTY
var skill := ""                # "add" | "sub" | "missing" | "mul" | "factor", the learning stat it counts toward
var visual := true             # show countable objects in the dialog


func is_correct(value: int) -> bool:
	return value == answer


## True for the questions about equal groups (the Island of Multiplication).
func is_groups() -> bool:
	return op == Op.MUL or op == Op.FACTOR


## The question as the child reads it, e.g. "3 + 2 = ?", "4 + ? = 7", "3 × 4 = ?" or "? × 4 = 12".
func question_text() -> String:
	match op:
		Op.ADD:
			return "%d + %d = ?" % [a, b]
		Op.SUB:
			return "%d − %d = ?" % [a, b]
		Op.MUL:
			return "%d × %d = ?" % [a, b]
		Op.FACTOR:
			return "? × %d = %d" % [b, total]
		_:
			return "%d + ? = %d" % [a, total]


## The equation with the answer filled in, for the "well done" line.
func solved_text() -> String:
	match op:
		Op.ADD:
			return "%d + %d = %d" % [a, b, answer]
		Op.SUB:
			return "%d − %d = %d" % [a, b, answer]
		Op.MUL, Op.FACTOR:
			return "%d × %d = %d" % [a, b, total]
		_:
			return "%d + %d = %d" % [a, answer, total]


## A short hint in simple words. Untranslated key; the dialog runs it through tr().
func hint_key() -> String:
	match op:
		Op.ADD:
			return "Count all the stones together."
		Op.SUB:
			return "Start with all the stones. Cross some out. Count what is left."
		Op.MUL:
			return "Count the groups one by one."
		Op.FACTOR:
			return "How many groups make the total?"
		_:
			return "Count the empty spots."


func to_dict() -> Dictionary:
	return {op = int(op), a = a, b = b, total = total, answer = answer, choices = choices.duplicate(), difficulty = difficulty, skill = skill}
