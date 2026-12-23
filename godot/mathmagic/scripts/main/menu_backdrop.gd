class_name MenuBackdrop
extends Node3D
## The living picture behind the menus: a little island with the mage cheering and the camera drifting.

var _cam: Camera3D
var _hero: Node3D
var _look := []               # hero id and outfit on show
var _worn := {}
var _t := 0.0


func _ready() -> void:
	LevelEnvironment.build(self, -10, 10)
	var g := Ground.new()
	g.length = 7
	g.rows = 5
	g.position = Vector3(-6, 0, -1)
	add_child(g)
	for p in [["hexagon/building_windmill_yellow", Vector3(-4.5, 0, -2.4), 2.4], ["hexagon/tree_single_A", Vector3(3.6, 0, -2.2), 2.6],
			["hexagon/tree_single_B", Vector3(5.6, 0, -1.2), 2.3], ["hexagon/building_home_A_blue", Vector3(1.5, 0, -3.2), 2.0],
			["hexagon/mountain_A_grass_trees", Vector3(-8, -1.2, -12), 4.0], ["hexagon/mountain_C_grass_trees", Vector3(6, -1.2, -13), 4.2],
			["hexagon/cloud_big", Vector3(-3, 8, -14), 2.0], ["dungeon/chest_gold", Vector3(2.8, 0, 0.6), 0.6]]:
		var n := Art.instance(p[0])
		n.position = p[1]
		n.scale = Vector3.ONE * p[2]
		add_child(n)
	for i in 5:
		var s := Art.counting_stone(1.4)
		s.position = Vector3(-1.9 + i * 0.55, 0.25, 1.6)
		add_child(s)
	show_outfit(ProgressManager.worn)
	ProgressManager.settings_changed.connect(_show_hero)
	ProgressManager.outfit_changed.connect(func(): show_outfit(ProgressManager.worn))
	_cam = Camera3D.new()
	_cam.fov = 45
	add_child(_cam)
	_cam.make_current()


func _process(delta: float) -> void:
	_t += delta * 0.15
	_cam.position = Vector3(sin(_t) * 1.5, 3.0, 9.5)
	_cam.look_at(Vector3(0, -0.6, 0))


## Dresses the hero: in what is worn, or in what the child is trying on in the shop.
func show_outfit(worn: Dictionary) -> void:
	_worn = worn.duplicate()
	_show_hero()


## The chosen hero stands in the middle and waves; picking another hero swaps it at once.
func _show_hero() -> void:
	var id: String = ProgressManager.settings.get("hero", "mage")
	if _look == [id, _worn]:
		return
	_look = [id, _worn.duplicate()]
	if _hero:
		_hero.queue_free()
	_hero = Art.hero(id)
	_hero.scale = Vector3.ONE * 0.72
	_hero.position = Vector3(-3.6, 0, 1.2)  # left of the menu cards, high enough to stay above the hero picker
	_hero.rotation_degrees.y = 25
	Outfit.dress(_hero, _worn)
	add_child(_hero)
	var pet := Pet.create(_worn.get("pet", ""), _hero)
	if pet:
		pet.offset = Vector3(-0.95, 0.35, 0.5)
		_hero.add_child(pet)
	(_hero.get_node("AnimationPlayer") as AnimationPlayer).play("Idle_B")
	Fx.sparkle(self, _hero.global_position + Vector3(0, 1.0, 0), Color("#ffe066"), 18, 4.0)
