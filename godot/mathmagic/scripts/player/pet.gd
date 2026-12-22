class_name Pet
extends Node3D
## A friend from the shop that tags along behind the hero. It floats after its target with a little delay, touches
## nothing and blocks nothing.

const SNAP := 7.0             # further away than this (a fall, a respawn) it simply appears next to the hero

var target: Node3D
var offset := Vector3(-1.0, 0.5, -0.5)   # from the target; x is turned to stay behind the way the hero faces
var _body: Node3D
var _t := 0.0


## A pet for an item id, or null when the slot is empty.
static func create(id: String, follow: Node3D) -> Pet:
	var body := Outfit.make_pet(id)
	if body == null:
		return null
	var p := Pet.new()
	p.name = "Pet"
	p.target = follow
	p.top_level = true  # moves on its own, though it lives and dies with the hero
	p._body = body
	p.add_child(body)
	return p


func _ready() -> void:
	if target:
		global_position = _goal()


func _goal() -> Vector3:
	var f: float = target.get("facing") if target.get("facing") != null else 1.0
	return target.global_position + Vector3(offset.x * f, offset.y, offset.z)


func _process(delta: float) -> void:
	if target == null or not is_instance_valid(target):
		return
	_t += delta
	var goal := _goal()
	if global_position.distance_to(goal) > SNAP:
		global_position = goal
	global_position = global_position.lerp(goal, 1.0 - exp(-5.0 * delta))
	_body.position.y = sin(_t * 3.0) * 0.08
	var dx := goal.x - global_position.x
	var yaw := deg_to_rad(55.0) * signf(dx) if absf(dx) > 0.3 else 0.0  # looks where it goes, else at the child
	_body.rotation.y = lerp_angle(_body.rotation.y, yaw, 1.0 - exp(-8.0 * delta))
