class_name CountingView
extends Control
## Draws a challenge as things to count:
##   a + b:  blue stones, a plus sign, orange stones           (ten-frame style, rows of five)
##   a - b:  a stones with the last b crossed out
##   a + ?:  a stones and dashed empty spots for the missing part
##   a × b:  a clusters of b stones, in two colours by turns so each group reads as one thing
##   ? × b:  the same clusters with a "?" over them: how many groups are there?
## With numbers on, every stone that matters gets its count: all of them for addition, the ones left for
## subtraction, the empty spots for the missing part. Equal groups are counted by groups instead: under each
## cluster stands the running total (4, 8, 12) for a × b, or the group's number (1, 2, 3) for ? × b.
## Where everything goes is worked out by layout(), which draws nothing, so tests can check it.

const BLUE := Color("#6f8dff")
const ORANGE := Color("#ffa94d")
const GRAY := Color("#c3c8d2")
const RED := Color("#ff6b6b")
const MIN_R := 6.0

var challenge: MathChallenge
var numbers := false


func show_challenge(c: MathChallenge, with_numbers: bool) -> void:
	challenge = c
	numbers = with_numbers
	queue_redraw()


## Everything to draw for a challenge in a box of `area` pixels:
##   stones: [{pos, r, color, empty, crossed, label, label_color}]  (label "" = none, drawn inside the stone)
##   texts:  [{pos, text, size, color}]                            (pos is the centre of the text)
##   columns: how many groups there are (0 for the ten-frame layouts); their stones carry `group`
static func layout(c: MathChallenge, with_numbers: bool, area: Vector2) -> Dictionary:
	if c == null:
		return {stones = [], texts = [], columns = 0}
	return _layout_groups(c, with_numbers, area) if c.is_groups() else _layout_frames(c, with_numbers, area)


static func _layout_frames(c: MathChallenge, with_numbers: bool, area: Vector2) -> Dictionary:
	var groups := []   # each: {n, color, crossed_from, empty}
	var sign := ""
	match c.op:
		MathChallenge.Op.ADD:
			groups = [{n = c.a, color = BLUE}, {n = c.b, color = ORANGE}]
			sign = "+"
		MathChallenge.Op.SUB:
			groups = [{n = c.a, color = BLUE, crossed_from = c.a - c.b}]
		_:
			groups = [{n = c.a, color = BLUE}, {n = c.b, color = ORANGE, empty = true}]
			sign = "+"
	var cols := 5
	var max_rows := 1
	var widths := []  # columns each group really uses, so the plus sign sits right between them
	for g in groups:
		max_rows = maxi(max_rows, ceili(g.n / float(cols)))
		widths.append(clampi(g.n, 1, cols))
	var gap_w := 60.0 if sign != "" else 0.0
	var units := 0
	for w in widths:
		units += w
	var r := minf((area.x - gap_w * (groups.size() - 1)) / (maxi(units, 5) * 2.4), (area.y - 8) / (max_rows * 2.5))
	r = clampf(r, MIN_R, 30.0)
	var step := r * 2.4
	var total_w := units * step + gap_w * (groups.size() - 1)
	var x0 := (area.x - total_w) / 2.0
	var y0 := (area.y - max_rows * r * 2.5) / 2.0 + r * 1.25
	var stones := []
	var texts := []
	var count := 0
	var gx := x0
	for gi in groups.size():
		var g: Dictionary = groups[gi]
		for i in g.n:
			var p := Vector2(gx + (i % cols) * step + step / 2.0, y0 + (i / cols) * r * 2.5)
			var crossed: bool = g.has("crossed_from") and i >= g.crossed_from
			var empty: bool = g.get("empty", false)
			var counted := not crossed and (c.op != MathChallenge.Op.MISSING or empty)
			var label := ""
			if with_numbers and counted:
				count += 1
				label = str(count)
			stones.append({pos = p, r = r, color = g.color, empty = empty, crossed = crossed, label = label,
				label_color = g.color if empty else Color.WHITE})
		gx += widths[gi] * step
		if gi < groups.size() - 1 and sign != "":
			texts.append({pos = Vector2(gx + gap_w / 2.0, y0), text = sign, size = int(r * 2.0), color = UiTheme.INK})
			gx += gap_w
	return {stones = stones, texts = texts, columns = 0}


## Equal groups: a clusters of b stones side by side, in two colours by turns, with a gap between them. A cluster
## is 1 to b stones tall, whichever shape lets the stones be biggest in this box: 3 × 3 in a wide view is three
## rows of three, 9 × 5 in a narrow one is nine columns of five. One line under the clusters is kept for the
## counting numbers and, for ? × b, one line above for the question mark, whether they show or not, so the
## stones do not jump when the hint comes on.
static func _layout_groups(c: MathChallenge, with_numbers: bool, area: Vector2) -> Dictionary:
	var factor := c.op == MathChallenge.Op.FACTOR
	var groups := maxi(c.a, 1)
	var per := maxi(c.b, 1)
	var step_k := 2.3                       # stone to stone, in radii
	var gap_k := 1.3                        # between clusters, in radii
	var line_k := 1.9                       # a line of text, in radii
	var lines := 2 if factor else 1
	var r := 0.0
	var tall := 1                           # stones in a cluster's column
	for h in range(1, per + 1):
		var w := ceili(per / float(h))
		var fit := minf((area.x - 8.0) / (groups * (w * step_k + gap_k)), (area.y - 6.0) / (h * step_k + lines * line_k))
		if fit > r + 0.01:
			r = fit
			tall = h
	r = clampf(r, MIN_R, 24.0)
	var wide := ceili(per / float(tall))
	var step := r * step_k
	var pitch := wide * step + r * gap_k    # a cluster and its gap
	var block_h := tall * step + lines * r * line_k
	var x0 := (area.x - groups * pitch) / 2.0 + r * gap_k / 2.0 + step / 2.0
	var top := (area.y - block_h) / 2.0
	var y0 := top + (r * line_k if factor else 0.0) + step / 2.0
	var font_size := int(clampf(r * 1.5, 11.0, 30.0))
	var stones := []
	var texts := []
	for g in groups:
		var color := BLUE if g % 2 == 0 else ORANGE
		for i in per:
			stones.append({pos = Vector2(x0 + g * pitch + (i % wide) * step, y0 + (i / wide) * step), r = r, color = color,
				empty = false, crossed = false, label = "", label_color = Color.WHITE, group = g})
		if with_numbers:  # counting by groups: 4, 8, 12 - or which group this is: 1, 2, 3
			texts.append({pos = Vector2(x0 + g * pitch + (wide - 1) * step / 2.0, y0 + (tall - 0.5) * step + r * line_k * 0.5),
				text = str(g + 1) if factor else str((g + 1) * c.b), size = font_size, color = color.darkened(0.25)})
	if factor and not with_numbers:
		texts.append({pos = Vector2(area.x / 2.0, top + r * line_k * 0.5), text = "?", size = int(clampf(r * 1.7, 14.0, 34.0)),
			color = UiTheme.INK})
	return {stones = stones, texts = texts, columns = groups}


func _draw() -> void:
	if challenge == null:
		return
	var font := get_theme_default_font()
	var d := layout(challenge, numbers, size)
	for s in d.stones:
		var p: Vector2 = s.pos
		var r: float = s.r
		if s.empty:
			_dashed_circle(p, r, s.color)
		else:
			draw_circle(p, r, GRAY if s.crossed else s.color)
			draw_circle(p + Vector2(-r * 0.3, -r * 0.3), r * 0.28, Color(1, 1, 1, 0.45))
		if s.crossed:
			draw_line(p + Vector2(-r, -r), p + Vector2(r, r), RED, 4.0)
			draw_line(p + Vector2(-r, r), p + Vector2(r, -r), RED, 4.0)
		if s.label != "":
			_text(font, p, s.label, int(r * 1.1), s.label_color)
	for t in d.texts:
		_text(font, t.pos, t.text, t.size, t.color)


## Text centred on a point.
func _text(font: Font, at: Vector2, s: String, fs: int, color: Color) -> void:
	var w := font.get_string_size(s, HORIZONTAL_ALIGNMENT_CENTER, -1, fs).x
	draw_string(font, at + Vector2(-w / 2.0, fs * 0.36), s, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, color)


func _dashed_circle(c: Vector2, r: float, col: Color) -> void:
	var segs := 16
	for i in segs:
		if i % 2 == 0:
			var a0 := TAU * i / segs
			var a1 := TAU * (i + 1) / segs
			draw_arc(c, r - 2, a0, a1, 4, col, 4.0)
