class_name Fx
extends RefCounted
## Short particle bursts (sparkles, splashes, dust, confetti). One-shot and freed when done, so they never pile up.
## Each particle is a camera-facing sprite from Kenney's Particle Pack (assets/particles/, white, tinted here):
## it turns, grows in, then shrinks and fades. Meshes and materials are shared per kind and colour.

## kind -> texture, sprite side against `size` (the textures fade to their edges, so the visible shape is
## smaller), blend (true = additive; on this bright island plain alpha reads better), gravity factor, spin
const KINDS := {
	sparkle = {tex = "sparkle", k = 9.0, add = false, g = 0.5, spin = 90.0},
	twinkle = {tex = "twinkle", k = 9.0, add = false, g = 0.6, spin = 180.0},
	glow = {tex = "glow", k = 4.0, add = false, g = 1.0, spin = 0.0},
	magic = {tex = "magic", k = 8.0, add = false, g = 0.25, spin = 120.0},
	smoke = {tex = "smoke", k = 9.0, add = false, g = -0.1, spin = 60.0},
	dirt = {tex = "dirt", k = 6.0, add = false, g = 1.0, spin = 200.0},
}

static var _meshes := {}
static var _materials := {}
static var _curve: Curve


static func burst(parent: Node, at: Vector3, color: Color, amount := 20, spread := 4.0, size := 0.12, life := 0.7,
		kind := "sparkle") -> void:
	if parent == null or not parent.is_inside_tree():
		return
	var spec: Dictionary = KINDS.get(kind, KINDS.sparkle)
	var p := CPUParticles3D.new()
	p.one_shot = true
	p.emitting = false
	p.amount = amount
	p.lifetime = life
	p.explosiveness = 0.95
	p.direction = Vector3.UP
	p.spread = 70.0
	p.initial_velocity_min = spread * 0.5
	p.initial_velocity_max = spread
	p.gravity = Vector3(0, -9.0 * spec.g, 0)
	p.damping_min = 1.0
	p.damping_max = 2.0
	p.scale_amount_min = 0.6
	p.scale_amount_max = 1.2
	p.scale_amount_curve = _grow_shrink()
	p.angle_min = 0.0
	p.angle_max = 360.0
	p.angular_velocity_min = -spec.spin
	p.angular_velocity_max = spec.spin
	p.color_ramp = _fade(color)
	p.mesh = _mesh(size * spec.k)
	p.material_override = _material(spec.tex, spec.add)
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(p)
	p.global_position = at
	p.emitting = true
	p.finished.connect(p.queue_free)


## A bright burst: sparkles plus one soft flash behind them.
static func sparkle(parent: Node, at: Vector3, color: Color, amount := 20, spread := 4.0) -> void:
	burst(parent, at, color, amount, spread)
	burst(parent, at, color.lightened(0.5), 1, 0.0, 0.35, 0.4, "magic")


static func confetti(parent: Node, at: Vector3) -> void:
	for c in [Color("#ff5f6d"), Color("#ffd166"), Color("#06d6a0"), Color("#4cc9f0"), Color("#c77dff")]:
		burst(parent, at, c, 14, 7.0, 0.1, 1.4, "twinkle")


## The colour over a particle's life: full for most of it, then gone.
static func _fade(color: Color) -> Gradient:
	var g := Gradient.new()
	var clear := color
	clear.a = 0.0
	g.set_color(0, color)
	g.set_color(1, clear)
	g.add_point(0.6, color)
	return g


static func _grow_shrink() -> Curve:
	if _curve == null:
		_curve = Curve.new()
		_curve.add_point(Vector2(0.0, 0.3))
		_curve.add_point(Vector2(0.15, 1.0))
		_curve.add_point(Vector2(0.7, 0.9))
		_curve.add_point(Vector2(1.0, 0.2))
	return _curve


static func _mesh(side: float) -> QuadMesh:
	var key := snappedf(side, 0.01)
	if not _meshes.has(key):
		var q := QuadMesh.new()
		q.size = Vector2(key, key)
		_meshes[key] = q
	return _meshes[key]


static func _material(tex: String, additive: bool) -> StandardMaterial3D:
	var key := "%s/%s" % [tex, additive]
	if not _materials.has(key):
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
		m.billboard_keep_scale = true
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD if additive else BaseMaterial3D.BLEND_MODE_MIX
		m.vertex_color_use_as_albedo = true
		m.albedo_texture = texture(tex)
		m.no_depth_test = false
		m.disable_receive_shadows = true
		_materials[key] = m
	return _materials[key]


static func texture(name: String) -> Texture2D:
	return load("res://assets/particles/%s.png" % name)
