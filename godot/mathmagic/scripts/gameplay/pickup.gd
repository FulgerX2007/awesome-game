class_name Pickup
extends Area3D
## A stone for the pouch or one of the level's three gems. Spins and bobs, flies to the mage when touched.
## The level counts them; a gem found on an earlier visit shows as a glassy ghost and counts only once.

signal collected(pickup: Pickup)

@export_enum("stone", "gem") var kind := "stone"

var taken := false
var _visual: Node3D
var _t := randf() * TAU
var ghost := false

const GEM_COLOR := Color("#ff5fb4")
const GEM_SCALE := 2.6

static var _gem_mat: StandardMaterial3D


func _ready() -> void:
	add_to_group("pickup")
	collision_layer = 0
	collision_mask = 2
	var cs := CollisionShape3D.new()
	var s := SphereShape3D.new()
	s.radius = 0.65
	cs.shape = s
	cs.position.y = 0.5
	add_child(cs)
	_visual = Node3D.new()
	add_child(_visual)
	if kind == "gem":
		# Kenney's faceted jewel, recoloured magic pink. The model sits off-centre in its 1 x 1 cell, so it is
		# moved onto a pivot that spins around its middle.
		var pivot := Node3D.new()
		pivot.position.y = 0.75
		_visual.add_child(pivot)
		var jewel := Art.kenney("kenney_platformer/jewel")
		jewel.scale = Vector3.ONE * GEM_SCALE
		jewel.position = Vector3(-0.5, -0.185, 0.5) * GEM_SCALE
		pivot.add_child(jewel)
		for m in jewel.find_children("*", "MeshInstance3D", true, false):
			(m as MeshInstance3D).material_override = _gem_material()
		var halo := Sprite3D.new()  # a soft pink glow behind it, so a gem reads as treasure from afar
		halo.texture = Fx.texture("glow")
		halo.modulate = Color(GEM_COLOR, 0.55)
		halo.pixel_size = 0.012
		halo.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		halo.shaded = false
		halo.position.y = 0.75
		_visual.add_child(halo)
	else:
		var st := Art.counting_stone(1.6)
		st.position.y = 0.45
		_visual.add_child(st)
		var glow := MeshInstance3D.new()  # a soft halo so stones read as collectible, not as scenery
		var q := SphereMesh.new()
		q.radius = 0.55
		q.height = 1.1
		glow.mesh = q
		glow.material_override = Art.material(Color("#fff3a0"), 0.8, 0.22)
		glow.position.y = 0.45
		glow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_visual.add_child(glow)
	body_entered.connect(_on_body)


## Pink, glossy and faintly glowing, so the facets catch the light as it spins. Shared by every gem.
static func _gem_material() -> StandardMaterial3D:
	if _gem_mat == null:
		_gem_mat = StandardMaterial3D.new()
		_gem_mat.albedo_color = GEM_COLOR
		_gem_mat.roughness = 0.2
		_gem_mat.metallic_specular = 0.9
		_gem_mat.emission_enabled = true
		_gem_mat.emission = GEM_COLOR
		_gem_mat.emission_energy_multiplier = 0.35
	return _gem_mat


func set_ghost() -> void:
	ghost = true
	for m in _visual.find_children("*", "GeometryInstance3D", true, false):
		(m as GeometryInstance3D).transparency = 0.6


func _process(delta: float) -> void:
	if taken:
		return
	_t += delta
	_visual.rotation.y += delta * (2.0 if kind == "gem" else 1.0)
	_visual.position.y = sin(_t * 2.5) * 0.1


func _on_body(body: Node) -> void:
	if taken or not body is Player:
		return
	taken = true
	set_deferred("monitoring", false)
	Sfx.play("gem" if kind == "gem" else "collect", randf_range(0.95, 1.1))
	Fx.sparkle(get_parent(), global_position + Vector3(0, 0.6, 0), Color("#ff8fd0") if kind == "gem" else Color("#fff1a0"), 16)
	var tw := create_tween()
	tw.tween_property(self, "global_position", (body as Node3D).global_position + Vector3(0, 1.0, 0), 0.25)
	tw.parallel().tween_property(_visual, "scale", Vector3.ONE * 0.2, 0.25)
	tw.tween_callback(queue_free)
	collected.emit(self)
