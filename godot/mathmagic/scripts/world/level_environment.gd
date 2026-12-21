class_name LevelEnvironment
extends RefCounted
## The shared look of every level: a bright sky, one sun with soft shadows and the sea around the island.
## Built in code so all five levels light the same way and none can drift.

const WATER_Y := -1.1

## The look of an island: the sky, the light, the sea and the ground (Ground reads the last three). "meadow" is the
## Island of Addition, a bright noon; "sunset" is the Island of Multiplication, a warm evening over lilac hills.
const THEMES := {
	meadow = {
		sky_top = Color("#4fa8f0"), sky_horizon = Color("#bfe6ff"), sky_bottom = Color("#2f7fb8"),
		ambient = Color("#c9dcff"), sun = Color("#fff4dd"), water_tint = Color(0.55, 0.75, 1.0),
		grass_tint = Color(0.62, 0.9, 0.55), earth_top = Color(0.8, 0.84, 0.7), earth_deep = Color(0.42, 0.52, 0.5),
	},
	sunset = {
		sky_top = Color("#5c6fd6"), sky_horizon = Color("#ffc7a1"), sky_bottom = Color("#3b4a9c"),
		ambient = Color("#ffd3dc"), sun = Color("#ffd7ae"), water_tint = Color(0.62, 0.6, 1.0),
		grass_tint = Color(0.5, 0.86, 0.78), earth_top = Color(0.78, 0.72, 0.82), earth_deep = Color(0.44, 0.4, 0.6),
	},
}


static func theme(name: String) -> Dictionary:
	return THEMES.get(name, THEMES.meadow)


static func build(parent: Node3D, min_x: float, max_x: float, theme_name := "meadow") -> void:
	var look := theme(theme_name)
	var env := Environment.new()
	var sky := Sky.new()
	var sm := ProceduralSkyMaterial.new()
	sm.sky_top_color = look.sky_top
	sm.sky_horizon_color = look.sky_horizon
	sm.ground_bottom_color = look.sky_bottom
	sm.ground_horizon_color = look.sky_horizon
	sm.sun_angle_max = 20.0
	sky.sky_material = sm
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = look.ambient
	env.ambient_light_energy = 0.3
	# Linear, not Filmic: Filmic flattened the pastel packs into a washed-out look. A touch more saturation and
	# contrast keeps the island as bright and toy-like as the models are meant to be.
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	env.tonemap_exposure = 1.0
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.15
	env.adjustment_contrast = 1.05
	env.glow_enabled = true
	env.glow_intensity = 0.25
	env.glow_hdr_threshold = 1.2
	var we := WorldEnvironment.new()
	we.environment = env
	parent.add_child(we)

	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-52, -35, 0)
	sun.light_energy = 0.95
	sun.light_color = look.sun
	sun.shadow_enabled = true
	sun.shadow_opacity = 0.55
	sun.directional_shadow_max_distance = 45.0
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	parent.add_child(sun)

	# the sea: one MultiMesh of water hexes from far behind the island to just in front of it
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = Art.mesh("hexagon/hex_water")
	var pts := []
	var x0 := floorf((min_x - 26.0) / 2.0) * 2.0
	for r in range(-9, 4):
		var z := r * Ground.ROW_Z
		var shift := 1.0 if absi(r) % 2 == 1 else 0.0
		var x := x0 + shift
		while x < max_x + 26.0:
			pts.append(Vector3(x, WATER_Y + 0.2, z))
			x += Ground.TILE_W
	mm.instance_count = pts.size()
	for i in pts.size():
		mm.set_instance_transform(i, Transform3D(Basis(), pts[i]))
	var water := MultiMeshInstance3D.new()
	water.multimesh = mm
	water.material_override = Art.tinted("hexagon/hex_water", look.water_tint)
	water.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(water)
