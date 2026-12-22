class_name GridBridgePuzzle
extends BridgePuzzle
## A bridge of equal spans: a spans of b stones each, nothing left of the old deck. The child works out how many
## stones it takes in all (a × b). Every spot lies along the bridge, where the camera shows each one; the spans
## take two colours by turns and a short post stands between them, so "three spans of four" is there to see.
## The right answer lays the stones span by span and counts by groups (4, 8, 12); a wrong one leaves holes or
## has stones left over, as on any bridge. `max_missing` is the most stones it may ask for.

const SPOT_COLORS := [Color("#9ee8ff"), Color("#ffd9a8")]
const STONE_COLORS := [Art.STONE_COLOR, Color("#ffa94d")]

var _dividers: Array[Node3D] = []


func prompt() -> String:
	return "Every span needs the same. How many stones in all?"


func _make_challenge() -> MathChallenge:
	return MathChallengeManager.create("mul", min_difficulty, max_difficulty, {max_unknown = max_missing})


func _slot_count() -> int:
	return challenge.total


func _has_deck(_i: int) -> bool:
	return false


func _span(k: int) -> int:
	return k / challenge.b


func _spot_color(k: int) -> Color:
	return SPOT_COLORS[_span(k) % 2]


func _stone_color(k: int) -> Color:
	return STONE_COLORS[_span(k) % 2]


## The count by groups, when a span is full.
func _count_label(k: int) -> String:
	return str(k + 1) if (k + 1) % challenge.b == 0 else ""


## A short post on each side of the bridge wherever one span ends and the next begins.
func _decorate() -> void:
	var wood := Art.material(Color("#8a5a33"))
	for span in range(1, challenge.a):
		for z in [-SLAB_D / 2.0 - 0.1, SLAB_D / 2.0 + 0.1]:
			var post := MeshInstance3D.new()
			var bm := BoxMesh.new()
			bm.size = Vector3(0.14, 0.75, 0.14)
			post.mesh = bm
			post.material_override = wood
			post.position = Vector3(span * challenge.b * _w(), 0.2, z)
			add_child(post)
			_dividers.append(post)
