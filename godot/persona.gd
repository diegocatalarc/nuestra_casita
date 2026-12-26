extends RefCounted
## Vuestro personaje, tal como va vestido en la casita: la página manda su malla con huesos (src/scene/personExport.js).

var node := Node3D.new()
var skel: Skeleton3D
var bone := {}
var hip_y := 0.44

static func make(d: Dictionary, mat: Material) -> RefCounted:
	var p = load("res://persona.gd").new()
	return p if p._build(d, mat) else null

func _build(d: Dictionary, mat: Material) -> bool:
	if not (d.get("bones") is Array and d.get("pos") is String):
		return false
	skel = Skeleton3D.new()
	var ibm := Marshalls.base64_to_raw(d["ibm"]).to_float32_array()
	var skin := Skin.new()
	for i in d["bones"].size():
		var b: Array = d["bones"][i] # [nombre, padre, x, y, z]
		skel.add_bone(b[0])
		if int(b[1]) >= 0:
			skel.set_bone_parent(i, int(b[1]))
		skel.set_bone_rest(i, Transform3D(Basis.IDENTITY, Vector3(b[2], b[3], b[4])))
		bone[b[0]] = i
		var m: int = i * 16
		skin.add_bind(i, Transform3D(Vector3(ibm[m], ibm[m + 1], ibm[m + 2]), Vector3(ibm[m + 4], ibm[m + 5], ibm[m + 6]), Vector3(ibm[m + 8], ibm[m + 9], ibm[m + 10]), Vector3(ibm[m + 12], ibm[m + 13], ibm[m + 14])))
	skel.reset_bone_poses()
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = _packed(TYPE_PACKED_VECTOR3_ARRAY, d["pos"], 12)
	a[Mesh.ARRAY_NORMAL] = _packed(TYPE_PACKED_VECTOR3_ARRAY, d["nor"], 12)
	a[Mesh.ARRAY_COLOR] = _packed(TYPE_PACKED_COLOR_ARRAY, d["col"], 16)
	a[Mesh.ARRAY_BONES] = Marshalls.base64_to_raw(d["bi"]).to_int32_array()
	a[Mesh.ARRAY_WEIGHTS] = Marshalls.base64_to_raw(d["bw"]).to_float32_array()
	a[Mesh.ARRAY_INDEX] = Marshalls.base64_to_raw(d["idx"]).to_int32_array()
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.skin = skin
	mi.extra_cull_margin = 2.0
	skel.add_child(mi)
	mi.skeleton = NodePath("..")
	node.add_child(skel)
	if bone.has("hips"):
		hip_y = float(d["bones"][bone["hips"]][3])
	return true

## Lista de vectores o colores a partir de sus bytes, sin recorrerla en GDScript (mismo formato que var_to_bytes: tipo, cuántos, datos).
static func _packed(type: int, b64: String, size: int) -> Variant:
	var raw := Marshalls.base64_to_raw(b64)
	return bytes_to_var(PackedInt32Array([type, raw.size() / size]).to_byte_array() + raw)

## Giro de un hueso (mismos ejes que src/scene/personPose.js).
func rot(n: String, x: float, y := 0.0, z := 0.0) -> void:
	if bone.has(n):
		skel.set_bone_pose_rotation(bone[n], Quaternion(Basis.from_euler(Vector3(x, y, z))))

## Montado: piernas a los lados y manos en las riendas. bob: compás del trote (−1..1) · joy: brazos arriba · hurt: tambaleo.
func ride(bob: float, joy := 0.0, hurt := 0.0) -> void:
	for s in [1.0, -1.0]:
		var q := "L" if s > 0.0 else "R"
		rot("leg" + q, -0.95 + bob * 0.04, 0.25 * s, 0.62 * s)
		rot("shin" + q, 1.0 - bob * 0.06, 0.0, -0.35 * s)
		rot("foot" + q, -0.15)
		rot("arm" + q, lerpf(-0.6 + bob * 0.08, -0.3, joy) + hurt * sin(hurt * 20.0) * 0.6, 0.0, lerpf(0.06, 2.0, joy) * s + hurt * 0.9 * s)
		rot("fore" + q, lerpf(-0.75 - bob * 0.16, -0.1, joy), 0.0, lerpf(-0.3, 0.4, joy) * s)
	rot("spine", 0.10 - bob * 0.04 - hurt * 0.25)
	rot("chest", 0.08 - bob * 0.03 - hurt * 0.15)
	rot("head", -0.12 + bob * 0.05 + hurt * 0.2)

## Sentado remando: side = remo que lleva (+1 su izquierda), p = 0..1 remada, on = está remando.
func row(side: float, p: float, on: bool) -> void:
	var w := cos(p * TAU) if on else 0.35
	for s in [1.0, -1.0]:
		var q := "L" if s > 0.0 else "R"
		rot("leg" + q, -1.38, 0.1 * s, 0.08 * s)
		rot("shin" + q, 0.75)
		var own: bool = s == side
		rot("arm" + q, -0.75 - w * 0.35, 0.0, (0.35 if own else -0.12) * s)
		rot("fore" + q, -0.65 + w * 0.45, 0.0, (0.1 if own else -0.55) * s)
	rot("spine", 0.05 + w * 0.16)
	rot("chest", 0.04 + w * 0.14)
	rot("head", -0.05 - w * 0.12)
