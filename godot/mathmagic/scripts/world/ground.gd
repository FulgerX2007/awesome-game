@tool
class_name Ground
extends StaticBody3D
## A strip of island made of hex tiles: grass on top, earth below, a box collider for the walkable top.
## The local origin is the top of the first tile's center; the strip runs to the right along +X.
## Tiles are 2 wide, 1 high. Rows go into the depth (Z); the player walks on the middle row at z = 0.

@export_range(1, 60) var length := 4:
	set(v):
		length = v
		_queue_build()
@export_range(1, 6) var rows := 3:
	set(v):
		rows = v
		_queue_build()
## hex: island ground of hex tiles. island: a floating grass platform (Kenney Mini Forest), one per tile.
@export_enum("hex", "island") var style := "hex":
	set(v):
		style = v
		_queue_build()
@export_range(1, 8) var height := 3:
	set(v):
		height = v
		_queue_build()

## The island's look, a key of LevelEnvironment.THEMES. Empty: the theme of the level this ground is in (its
## world's), or "meadow" where there is no level (the menu, the editor).
@export var theme := "":
	set(v):
		theme = v
		_queue_build()

const TILE_W := 2.0
const ROW_Z := 1.732
## The earth under the grass gets darker and cooler with depth, so a tall cliff reads as rock in shade and not
## as one bright yellow-green wall: the theme's earth_top right under the grass, earth_deep DEEP_AT layers down.
const DEEP_AT := 5.0
const ISLAND_SCALE := Vector3(2.0, 2.0, 2.1)   # the Kenney platform is 1 x 0.47 x 1, its top at 0.47
const ISLAND_TOP := 0.47

var _dirty := false


func _ready() -> void:
	collision_layer = 1
	collision_mask = 0
	_build()


func _queue_build() -> void:
	if not is_inside_tree() or _dirty:
		return
	_dirty = true
	_build.call_deferred()


func _build() -> void:
	_dirty = false
	for c in get_children():
		if c.has_meta("generated"):
			c.free()
	if style == "island":
		_build_islands()
		return
	var colors := look()
	var top := []
	var below := []
	var shades := []
	var mid := (rows - 1) / 2.0
	for r in rows:
		var shift := 1.0 if int(abs(r - mid)) % 2 == 1 else 0.0
		var z := (r - mid) * ROW_Z
		var n := length - (1 if shift > 0.0 else 0)
		for i in n:
			var x := i * TILE_W + shift
			top.append(Vector3(x, 0, z))
			for h in range(1, height):
				below.append(Vector3(x, -h, z))
				shades.append(colors.earth_top.lerp(colors.earth_deep, minf((h - 1) / (DEEP_AT - 1.0), 1.0)))
	_add_multimesh("hexagon/hex_grass", top, colors.grass_tint)
	_add_multimesh("hexagon/hex_grass_bottom", below, Color.WHITE, shades)
	var col := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(length * TILE_W, height, maxf(rows, 1) * ROW_Z + 0.6)
	col.shape = box
	col.position = Vector3((length - 1) * TILE_W / 2.0, -height / 2.0, 0)
	col.set_meta("generated", true)
	add_child(col)


## The colours of this ground: its own theme, else its level's, else the meadow.
func look() -> Dictionary:
	if theme != "":
		return LevelEnvironment.theme(theme)
	var n := get_parent()
	while n:
		if n.get("level_index") is int and n.has_method("theme_name"):
			return LevelEnvironment.theme(n.theme_name())
		n = n.get_parent()
	return LevelEnvironment.theme("meadow")


func _build_islands() -> void:
	for i in length:
		var n := Art.instance("kenney_forest/platform")
		n.scale = ISLAND_SCALE
		n.position = Vector3(i * TILE_W, -ISLAND_TOP * ISLAND_SCALE.y, 0)
		n.set_meta("generated", true)
		add_child(n)
	var col := CollisionShape3D.new()
	var box := BoxShape3D.new()
	var h := ISLAND_TOP * ISLAND_SCALE.y
	box.size = Vector3(length * TILE_W - 0.1, h, 1.9)
	col.shape = box
	col.position = Vector3((length - 1) * TILE_W / 2.0, -h / 2.0, 0)
	col.set_meta("generated", true)
	add_child(col)


## `colors`, when given, tints each tile on its own (one per point).
func _add_multimesh(key: String, points: Array, tint: Color, colors := []) -> void:
	if points.is_empty():
		return
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = Art.mesh(key)
	mm.use_colors = not colors.is_empty()
	mm.instance_count = points.size()
	for i in points.size():
		mm.set_instance_transform(i, Transform3D(Basis(), points[i]))
		if mm.use_colors:
			mm.set_instance_color(i, colors[i])
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	if mm.use_colors:
		var m := Art.tinted(key, Color.WHITE) as StandardMaterial3D  # its own copy of the pack's material
		m.vertex_color_use_as_albedo = true
		mmi.material_override = m
	elif tint != Color.WHITE:
		mmi.material_override = Art.tinted(key, tint)
	mmi.set_meta("generated", true)
	add_child(mmi)


## World-space x of the strip's left and right walkable edges.
func left_x() -> float:
	return global_position.x - TILE_W / 2.0


func right_x() -> float:
	return global_position.x + (length - 0.5) * TILE_W
