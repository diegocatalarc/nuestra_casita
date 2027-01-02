extends "res://mini.gd"
## «Carrera del burro»: 60 segundos por un camino del valle recogiendo zanahorias, con vuestro personaje montado.
## Misma pista para las dos personas el mismo día (semilla de la URL). Tres corazones: cada golpe quita uno y da 2 s de
## protección; sin corazones la carrera acaba antes, pero lo recogido se queda. No toca la energía de la casita.

const LANE_W := 1.7
const RUN_TIME := 60.0
const GRAVITY := 24.0
const JUMP_V := 8.2
const HEARTS := 3
const SAFE := 2.0                # segundos de protección tras un golpe

var T: Dictionary = {}
var rng := RandomNumberGenerator.new()
var drng := RandomNumberGenerator.new() # paisaje: aparte, para que la pista no dependa de él

var state := "intro"            # intro · count · run · end
var count_t := 0.0
var time_left := RUN_TIME
var dist := 0.0
var carrots := 0
var lane := 1
var px := 0.0
var py := 0.0
var vy := 0.0
var stumble := 0.0
var hearts := HEARTS
var safe := 0.0
var joy := 0.0
var goal_z := -1.0               # la meta aparece en los últimos segundos
var goal: Node3D
var mill: Array = []             # aspas de molino que giran
var anim_t := 0.0
var next_row := 14.0
var next_deco := 0.0
var objs: Array = []             # {node, kind, lane, z, y, taken}
var decos: Array = []
var best := 0
var end_t := 0.0
var touch_start := Vector2.ZERO
var touching := false
var sent := false

var donkey: Node3D
var shadow: MeshInstance3D
var anim: AnimationPlayer
var mount_mat: ShaderMaterial
var rider: RefCounted
var rider_mat: ShaderMaterial
var cam: Camera3D
var ground: MeshInstance3D
var hills: Node3D
var hud: Dictionary = {}

# ---------------------------------------------------------------- textos
const TEXTS := {
	"es": {
		"title": "Carrera del burro", "title_horse": "Carrera a caballo",
		"intro": "Recoge zanahorias durante 60 segundos. Tienes 3 corazones:\ncada golpe quita uno, y los corazones del camino los devuelven.\nIzquierda y derecha para cambiar de carril, arriba o espacio para saltar.\nEn el móvil: desliza o toca los lados (el centro salta).",
		"start": "Toca o pulsa espacio para empezar", "carrots": "Zanahorias", "time": "Tiempo", "best": "Récord",
		"same": "Hoy la pista es la misma para los dos", "end": "¡Llegasteis!", "score": "%d zanahorias",
		"record": "¡Nuevo récord de la pareja!", "again": "Otra vez", "back": "Volver a la casita", "oops": "¡Ay!", "splash": "¡Chof!", "life": "¡Un corazón!",
		"out": "¡Sin corazones!", "kept": "%d zanahorias: las que recogiste se quedan contigo",
		"go": "¡Ya!",
	},
	"en": {
		"title": "Donkey race", "title_horse": "Horse race",
		"intro": "Collect carrots for 60 seconds. You have 3 hearts:\nevery hit takes one, and hearts on the road give them back.\nLeft and right to change lanes, up or space to jump.\nOn mobile: swipe or tap the sides (the middle jumps).",
		"start": "Tap or press space to start", "carrots": "Carrots", "time": "Time", "best": "Record",
		"same": "Today the track is the same for both of you", "end": "You made it!", "score": "%d carrots",
		"record": "New couple record!", "again": "Again", "back": "Back home", "oops": "Ouch!", "splash": "Splash!", "life": "A heart!",
		"out": "Out of hearts!", "kept": "%d carrots: you keep the ones you collected",
		"go": "Go!",
	},
}

func _ready() -> void:
	T = TEXTS.get(params.get("lang", "es"), TEXTS["es"])
	rng.seed = Bridge.seed_of("carrera" + str(params.get("seed", "nc")))
	drng.seed = rng.seed + 7
	best = int(params.get("best", "0"))
	_build_world()
	_build_donkey()
	_build_hud()
	_show_intro()
	if params.has("time"):            # solo pruebas: partida corta
		time_left = float(params["time"])
	if params.has("auto"): # solo pruebas: 1 = piloto automático · 2 = empieza sola y no esquiva (para gastar los corazones)
		_begin()
	for i in 40:
		_spawn_deco()
	Bridge.listen(Callable(), _on_look)
	Bridge.send({"event": "ready", "game": "carrera"})

# ---------------------------------------------------------------- utilidades de modelos
func lane_x(l: int) -> float:
	return (l - 1) * LANE_W

# ---------------------------------------------------------------- mundo
func _build_world() -> void:
	build_sky()
	ground = strip(self, 130, preload("res://suelo.gdshader"), Vector3(0, 0, -80), {"ancho": LANE_W * 1.5 + 0.4})
	hills = build_mountains()
	cam = Camera3D.new()
	cam.fov = 58
	cam.far = 320.0
	add_child(cam)

func _build_donkey() -> void:
	var kind := "horse" if params.get("mount", "donkey") == "horse" else "donkey"
	donkey = Node3D.new()
	add_child(donkey)
	shadow = blob(self, 0.55)
	var m: Node3D = load("res://modelos/%s.glb" % kind).instantiate()
	m.scale = Vector3.ONE * (1.2 if kind == "horse" else 1.02)
	m.rotation.y = PI # los modelos miran a +Z y aquí se avanza hacia −Z
	donkey.add_child(m)
	mount_mat = paint("#ffffff", 0.7, true).duplicate()
	for n in m.find_children("*", "MeshInstance3D", true, false):
		n.material_override = mount_mat
		n.extra_cull_margin = 14.0
	anim = m.find_children("*", "AnimationPlayer", true, false)[0]
	for a in anim.get_animation_list():
		anim.get_animation(a).loop_mode = Animation.LOOP_LINEAR
	anim.play("idle")

## Llega vuestro personaje desde la casita: se sube a la montura.
func _on_look(d: Dictionary) -> void:
	if rider != null or not d.get("a") is Dictionary:
		return
	rider_mat = paint("#ffffff", 0.7, true).duplicate()
	rider = Persona.make(d["a"], rider_mat)
	if rider == null:
		return
	donkey.add_child(rider.node)
	rider.node.rotation.y = PI
	rider.node.position = Vector3(0, (0.64 if params.get("mount", "") == "horse" else 0.53) + 0.26 - rider.hip_y, 0.05)

# ---------------------------------------------------------------- objetos de la pista
## La pista se complica poco a poco: primero un obstáculo suelto, luego parejas, y al final pasos estrechos en los que hay que saltar.
func _spawn_row(z: float) -> void:
	var r := rng.randf()
	var l := rng.randi_range(0, 2)
	var hard := clampf((z - 90.0) / 480.0, 0.0, 1.0)
	if r < 0.24 - hard * 0.12:
		for i in 5:
			_add("carrot", l, z - i * 1.4, 0.55)
	elif r < 0.42 - hard * 0.12:
		_add("bale", l, z, 0.0)
		var l2 := (l + rng.randi_range(1, 2)) % 3
		for i in 3:
			_add("carrot", l2, z - i * 1.4, 0.55)
	elif r < 0.56 - hard * 0.08: # de lado a lado: hay que saltar
		var kind := "fence" if rng.randf() < 0.5 else "log"
		for k in 3:
			_add(kind, k, z, 0.0)
		_add("carrot", rng.randi_range(0, 2), z, 1.7)
	elif r < 0.74: # solo un carril libre
		for k in 3:
			if k != l:
				_add("bale" if rng.randf() < 0.6 else "rock", k, z, 0.0)
		if rng.randf() < 0.24:
			_add("heart", l, z, 0.7)
		elif rng.randf() < hard * 0.75: # …y encima con un tronco o una valla
			_add("log" if rng.randf() < 0.5 else "fence", l, z, 0.0)
			_add("gold", l, z, 1.7)
		else:
			_add("carrot", l, z, 0.55)
	elif r < 0.87: # charcos: frenan y salpican
		for k in 3:
			if k != l:
				_add("puddle", k, z, 0.0)
		for i in 2:
			_add("carrot", (l + 1) % 3, z - i * 1.2, 1.6)
	else:
		_add("rock", l, z, 0.0)
		_add("gold" if rng.randf() < 0.35 else "carrot", l, z - 3.0, 0.55)

func _add(kind: String, l: int, z: float, y: float) -> void:
	var n := Node3D.new()
	n.position = Vector3(lane_x(l), y, -z)
	add_child(n)
	match kind:
		"carrot", "gold":
			if y < 1.0:
				blob(n, 0.18, Vector3(0, -y, 0))
			put(n, "zanahoria", Vector3.ZERO, {"line": true, "s": 1.25, "tint": "#ffd23a" if kind == "gold" else "#f5832a", "glow": 0.35 if kind == "gold" else 0.1})
		"heart":
			blob(n, 0.24, Vector3(0, -y, 0))
			put(n, "corazon", Vector3.ZERO, {"line": true, "s": 1.25, "glow": 0.25})
		"bale":
			blob(n, 0.9)
			put(n, "fardo", Vector3.ZERO, {"line": true})
		"fence":
			blob(n, 0.75)
			put(n, "valla", Vector3.ZERO, {"line": true, "s": 1.02})
		"log":
			blob(n, 0.85)
			put(n, "tronco", Vector3.ZERO, {"line": true})
		"puddle":
			put(n, "charco")
		"rock":
			blob(n, 0.65)
			put(n, "piedra", Vector3.ZERO, {"line": true, "rot": z * 1.7})
	objs.append({"node": n, "kind": kind, "lane": l, "z": z, "y": y, "taken": false})

## Orillas del camino: cerca a tramos, farolillos, y bosque del valle (los mismos árboles que en la casita).
func _spawn_deco() -> void:
	var z := next_deco
	next_deco += 2.0
	var i := int(z / 2.0)
	for side in [-1.0, 1.0]:
		var edge: float = side * (LANE_W * 1.5 + 0.85)
		if int(z / 26.0 + (0.0 if side < 0.0 else 1.0)) % 2 == 0:
			_deco("cerca", Vector3(edge, 0, -z), {})
		elif i % 6 == 0:
			_deco("farol", Vector3(edge + side * 0.2, 0, -z), {"rot": PI if side > 0.0 else 0.0, "glow": 0.12})
		elif drng.randf() < 0.4:
			_deco("flores", Vector3(edge + side * drng.randf_range(0.3, 1.2), 0, -z), {"tint": ["#ffffff", "#ffd75e", "#f49bbb", "#b9a0f0"][drng.randi_range(0, 3)]})
		var r := drng.randf()
		var off: float = LANE_W * 1.5 + drng.randf_range(2.6, 6.5)
		if r < 0.5: # primera fila, baja: no tapa el camino
			var name: String = ["mata1", "mata2", "roca1", "roca2", "tocon", "flores"][drng.randi_range(0, 5)]
			_deco(name, Vector3(side * off, 0, -z - drng.randf_range(0, 1.5)), {"rot": drng.randf_range(0, TAU), "s": drng.randf_range(0.8, 1.25), "tint": "#ffe9a8", "blob": 0.6 if name != "flores" else 0.0})
		if i % 2 == 0: # bosque
			var tree: String = ["roble", "olmo", "alamo", "frutal", "pino1", "pino2", "pino3"][drng.randi_range(0, 6)]
			_deco(tree, Vector3(side * (off + drng.randf_range(2.5, 9.0)), 0, -z - drng.randf_range(0, 2.0)), {"rot": drng.randf_range(0, TAU), "s": drng.randf_range(1.35, 2.1), "blob": 1.0})
	if i % 90 == 45:
		var q := Vector3(-15.0 if i % 180 == 45 else 15.0, 0, -z)
		var h := _deco("molino", q, {"rot": -signf(q.x) * 0.9, "s": 1.7, "blob": 1.8})
		var a := put(h, "aspas", Vector3(0, 3.0, 1.4)) # mismo eje que en scene/Places.jsx
		mill.append(a)

func _deco(name: String, pos: Vector3, o: Dictionary) -> MeshInstance3D:
	var n := put(self, name, pos, o)
	if float(o.get("blob", 0.0)) > 0.0:
		blob(n, o["blob"])
	decos.append(n)
	return n

## La casita y el arco de flores esperan al final.
func _build_goal() -> void:
	goal = Node3D.new()
	goal.position = Vector3(0, 0, -goal_z)
	add_child(goal)
	put(goal, "meta", Vector3.ZERO, {"line": true})
	put(goal, "casita", Vector3(9.5, 0, -7.0), {"rot": -0.75, "s": 1.5})
	blob(goal, 5.0, Vector3(9.5, 0, -7.0))

# ---------------------------------------------------------------- interfaz
func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(root)

	var bar := HBoxContainer.new()
	bar.set_anchors_preset(Control.PRESET_TOP_WIDE)
	bar.offset_top = 14
	bar.offset_left = 60
	bar.offset_right = -60
	bar.alignment = BoxContainer.ALIGNMENT_CENTER
	bar.add_theme_constant_override("separation", 14)
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(bar)
	var hp := PanelContainer.new()
	hp.add_theme_stylebox_override("panel", _panel_style("#fff7efe6", 18))
	hp.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bar.add_child(hp)
	hud["hearts"] = hearts_bar(hp, HEARTS)
	for k in ["carrots", "time", "best"]:
		var p := PanelContainer.new()
		p.add_theme_stylebox_override("panel", _panel_style("#fff7efe6", 18))
		p.mouse_filter = Control.MOUSE_FILTER_IGNORE
		bar.add_child(p)
		hud[k] = _label(p, 24)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(center)
	hud["center"] = center
	var card := PanelContainer.new()
	card.add_theme_stylebox_override("panel", _panel_style("#fff7eff2", 28))
	center.add_child(card)
	hud["card"] = card
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 14)
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	card.add_child(col)
	hud["title"] = _label(col, 44, "#b0506e")
	hud["body"] = _label(col, 22)
	hud["body"].autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hud["body"].custom_minimum_size = Vector2(520, 0)
	hud["hint"] = _label(col, 22, "#8a7462")
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 16)
	col.add_child(row)
	hud["again"] = _button(row, T["again"], false, _restart)
	hud["back"] = _button(row, T["back"], true, _close)
	hud["row"] = row

	hud["big"] = _label(center, 120, "#ffffff")
	hud["big"].add_theme_color_override("font_outline_color", Color("#e88aa6"))
	hud["big"].add_theme_constant_override("outline_size", 18)
	hud["big"].visible = false
	hud["pop"] = _label(root, 34, "#ffffff")
	hud["pop"].add_theme_color_override("font_outline_color", Color("#d0607e"))
	hud["pop"].add_theme_constant_override("outline_size", 12)
	hud["pop"].set_anchors_preset(Control.PRESET_CENTER)
	hud["pop"].modulate.a = 0.0
	_update_hud()

func _update_hud() -> void:
	if int(hud["hearts"].get_meta("n")) != hearts:
		hud["hearts"].set_meta("n", hearts)
		hud["hearts"].queue_redraw()
	hud["carrots"].text = "%s  %d" % [T["carrots"], carrots]
	hud["time"].text = "%s  %d" % [T["time"], ceili(max(time_left, 0.0))]
	hud["best"].text = "%s  %d" % [T["best"], max(best, carrots if state == "end" else 0)]

func _show_intro() -> void:
	state = "intro"
	hud["card"].visible = true
	hud["title"].text = T["title_horse"] if params.get("mount", "") == "horse" else T["title"]
	hud["body"].text = T["intro"]
	hud["hint"].text = T["start"] + "\n" + T["same"]
	hud["row"].visible = false
	_place_camera(1.0)

func _pop(text: String) -> void:
	hud["pop"].text = text
	hud["pop"].modulate.a = 1.0
	hud["pop"].position = Vector2(-120, -40)
	hud["pop"].size = Vector2(240, 60)

# ---------------------------------------------------------------- flujo
func _begin() -> void:
	state = "count"
	count_t = 3.0
	hud["card"].visible = false
	hud["big"].visible = true

func _restart() -> void:
	for o in objs:
		o["node"].queue_free()
	objs.clear()
	rng.seed = Bridge.seed_of("carrera" + str(params.get("seed", "nc")))
	dist = 0.0
	next_row = 14.0
	carrots = 0
	hud["center"].offset_bottom = 0.0
	donkey.rotation.y = 0.0
	time_left = RUN_TIME
	hearts = HEARTS
	safe = 0.0
	joy = 0.0
	goal_z = -1.0
	if goal != null:
		goal.queue_free()
		goal = null
	for d in decos:
		d.queue_free()
	decos.clear()
	mill.clear()
	next_deco = 0.0
	drng.seed = Bridge.seed_of("carrera" + str(params.get("seed", "nc"))) + 7
	lane = 1
	px = 0.0
	py = 0.0
	vy = 0.0
	stumble = 0.0
	sent = false
	_update_hud()
	_begin()

func _close() -> void:
	Bridge.send({"event": "close", "game": "carrera"})

func _finish() -> void:
	state = "end"
	end_t = anim_t
	safe = 0.0
	hud["center"].offset_bottom = -150.0 # deja ver a quien ha corrido
	var record := carrots > best
	hud["card"].visible = true
	hud["row"].visible = true
	var out := hearts <= 0
	hud["title"].text = T["out"] if out else T["end"]
	hud["body"].text = (T["kept"] if out else T["score"]) % carrots
	joy = 0.0 if out else 1.0
	hud["hint"].text = T["record"] if record else ""
	if record:
		best = carrots
	_update_hud()
	if not sent:
		sent = true
		Bridge.send({"event": "done", "game": "carrera", "score": carrots, "dist": int(dist), "hearts": hearts})

func _move(d: int) -> void:
	if state != "run":
		return
	lane = clampi(lane + d, 0, 2)

func _jump() -> void:
	if state == "run" and py <= 0.001:
		vy = JUMP_V

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		var k: int = event.keycode
		if state == "intro" and (k == KEY_SPACE or k == KEY_ENTER or k == KEY_UP):
			_begin()
		elif k == KEY_LEFT or k == KEY_A:
			_move(-1)
		elif k == KEY_RIGHT or k == KEY_D:
			_move(1)
		elif k == KEY_UP or k == KEY_W or k == KEY_SPACE:
			_jump()
	elif event is InputEventScreenTouch:
		if event.pressed:
			touching = true
			touch_start = event.position
		elif touching:
			touching = false
			if state == "intro":
				_begin()
				return
			var d: Vector2 = event.position - touch_start
			if d.length() < 30.0:
				var w := get_viewport().get_visible_rect().size.x
				if event.position.x < w / 3.0:
					_move(-1)
				elif event.position.x > w * 2.0 / 3.0:
					_move(1)
				else:
					_jump()
			elif abs(d.x) > abs(d.y):
				_move(1 if d.x > 0 else -1)
			elif d.y < 0:
				_jump()

# ---------------------------------------------------------------- bucle
func _speed() -> float:
	var base: float = 9.0 + minf(7.0, dist / 70.0)
	return base * (0.5 + 0.5 * (1.0 - clampf(stumble, 0.0, 1.0)))

var portrait := false

func _place_camera(k: float) -> void:
	var z := -dist
	# en vertical: más alta y mirando más hacia abajo (menos cielo, burro más grande abajo)
	var target := Vector3(px * 0.35, 4.4, z + 3.4) if portrait else Vector3(px * 0.35, 3.3, z + 5.4)
	cam.position = cam.position.lerp(target, k)
	cam.look_at(Vector3(px * 0.5, 0.2 if portrait else 0.9, z - (7.0 if portrait else 6.0)), Vector3.UP)

func _process(delta: float) -> void:
	delta = min(delta, 0.5 if params.has("auto") else 0.05)
	anim_t += delta
	if hud["pop"].modulate.a > 0.0:
		hud["pop"].modulate.a = max(0.0, hud["pop"].modulate.a - delta * 1.2)
		hud["pop"].position.y -= delta * 40.0
	if state == "count":
		count_t -= delta
		hud["big"].text = str(ceili(count_t)) if count_t > 0.0 else T["go"]
		if count_t <= -0.5:
			hud["big"].visible = false
			state = "run"
	var running := state == "run"
	if running and params.get("auto", "") == "1":
		_autopilot()
	if running:
		time_left -= delta
		if goal_z < 0.0 and time_left < 5.0: # la meta se coloca donde se llegará a tiempo
			goal_z = dist + _speed() * maxf(1.0, time_left)
			_build_goal()
			for q in range(objs.size() - 1, -1, -1):
				if objs[q]["z"] > goal_z - 7.0:
					objs[q]["node"].queue_free()
					objs.remove_at(q)
		if goal_z > 0.0 and dist >= goal_z:
			time_left = 0.0
			_finish()
		time_left = maxf(time_left, 0.0)
		dist += _speed() * delta
		safe = maxf(0.0, safe - delta)
		stumble = max(0.0, stumble - delta * 0.8)
	# jugador
	px = lerpf(px, lane_x(lane), min(1.0, delta * 12.0))
	vy -= GRAVITY * delta
	py = max(0.0, py + vy * delta)
	if py == 0.0:
		vy = 0.0
	donkey.position = Vector3(px, py, -dist)
	shadow.position = Vector3(px, 0.02, -dist)
	var sh := 1.0 / (1.0 + py * 0.6)
	shadow.scale = Vector3(0.5 * sh, 1, 0.95 * sh)
	donkey.rotation.z = (lane_x(lane) - px) * -0.12
	var glide := 0.0
	if state == "end": # se para poco a poco
		glide = maxf(0.0, 6.0 - (anim_t - end_t) * 5.0) if hearts > 0 else 0.0
		dist += glide * delta
	var moving := running or glide > 0.5
	var pace := (_speed() if running else glide) / 9.0
	var clip := "walk" if moving else ("happy" if state == "end" and hearts > 0 else "idle")
	if anim.current_animation != clip:
		anim.play(clip, 0.2)
	anim.speed_scale = (0.25 if py > 0.05 else 1.9 * pace) if moving else 1.0
	var beat := sin(anim_t * 13.0 * pace) if moving and py <= 0.05 else 0.0
	if moving:
		donkey.position.y += absf(beat) * 0.07
	donkey.rotation.x = clampf(vy * 0.045, -0.3, 0.3) if py > 0.05 else beat * 0.035
	if state == "end" and hearts > 0 and glide <= 0.5: # al llegar se gira a saludar
		donkey.rotation.y = lerpf(donkey.rotation.y, 2.7, minf(1.0, delta * 3.0))
	var flash := 0.55 if safe > 0.0 and fmod(safe, 0.3) > 0.15 else 0.0 # protección: parpadea
	mount_mat.set_shader_parameter("parpadeo", flash)
	if rider != null:
		rider_mat.set_shader_parameter("parpadeo", flash)
		joy = maxf(0.0, joy - delta * (0.25 if state == "end" else 1.6))
		rider.ride(beat, 1.0 if state == "end" and hearts > 0 else minf(1.0, joy * 1.6), clampf(stumble, 0.0, 1.0))
	# mundo
	bend(dist)
	ground.position.z = snappedf(-dist, 3.0) - 80.0
	hills.position = Vector3(-sin(dist / 60.0) * 26.0, 0, -dist)
	for m in mill:
		if is_instance_valid(m):
			m.rotation.z += delta * 0.9
	while next_row < dist + 75.0:
		if next_row > 18.0 and (goal_z < 0.0 or next_row < goal_z - 7.0):
			_spawn_row(next_row)
		next_row += clampf(11.5 - next_row / 170.0, 7.4, 11.5)
	while next_deco < dist + 95.0:
		_spawn_deco()
	for i in range(decos.size() - 1, -1, -1):
		if decos[i].position.z > -dist + 10.0:
			decos[i].queue_free()
			decos.remove_at(i)
	for i in range(objs.size() - 1, -1, -1):
		var o: Dictionary = objs[i]
		var n: Node3D = o["node"]
		if o["kind"] in ["carrot", "gold", "heart"]:
			n.rotation.y = anim_t * 2.5
			n.position.y = o["y"] + sin(anim_t * 3.0 + o["z"]) * 0.08
		if running and not o["taken"] and abs(o["z"] - dist) < 0.7 and o["lane"] == lane:
			_hit(o)
		if n.position.z > -dist + 8.0:
			n.queue_free()
			objs.remove_at(i)
	# en vertical (móvil) se mantiene el ancho: los tres carriles siempre caben
	var vs := get_viewport().get_visible_rect().size
	portrait = vs.x < vs.y
	hud["best"].get_parent().visible = not portrait
	if portrait:
		cam.keep_aspect = Camera3D.KEEP_WIDTH
		cam.fov = 62.0
	else:
		cam.keep_aspect = Camera3D.KEEP_HEIGHT
		cam.fov = 58.0
	_place_camera(min(1.0, delta * 6.0))
	if running:
		_update_hud()

## Piloto automático (solo pruebas): mira la fila siguiente, busca un carril libre y salta lo que se puede saltar.
func _autopilot() -> void:
	var near := 99.0
	for o in objs:
		var ahead: float = o["z"] - dist
		if ahead > 0.2 and o["kind"] in ["bale", "fence", "log", "rock", "puddle"]:
			near = minf(near, ahead)
	if near > 9.0:
		return
	var row := {}
	for o in objs:
		if absf(o["z"] - dist - near) < 0.8 and o["kind"] in ["bale", "fence", "log", "rock", "puddle"]:
			row[o["lane"]] = o["kind"]
	if near < 6.0 and row.has(lane) and (row[lane] == "bale" or row.size() < 3):
		for l in [1, 0, 2]:
			if not row.has(l):
				lane = l
				return
		for l in [1, 0, 2]:
			if row[l] != "bale":
				lane = l
				return
	if row.has(lane) and row[lane] != "bale" and near < _speed() * 0.2:
		_jump()

func _hit(o: Dictionary) -> void:
	var kind: String = o["kind"]
	var n: Node3D = o["node"]
	match kind:
		"carrot", "gold", "heart":
			if abs(py - o["y"]) + 0.55 > 1.4:
				return
			o["taken"] = true
			n.visible = false
			if kind == "heart" and hearts < HEARTS:
				hearts += 1
				_pop(T["life"])
			else:
				var add: int = {"carrot": 1, "gold": 3, "heart": 5}[kind]
				carrots += add
				if add > 1:
					_pop("+%d" % add)
			joy = 1.0 if kind != "carrot" else joy
			burst(n.position, {"carrot": "#ffb45e", "gold": "#ffe07a", "heart": "#ff8fb0"}[kind], 8 if kind == "carrot" else 14)
		"fence", "rock", "log":
			if py > 0.42:
				return
			_stumble(o)
		"puddle":
			if py > 0.12:
				return
			o["taken"] = true
			stumble = maxf(stumble, 0.7)
			burst(Vector3(px, 0.1, -dist - 0.4), "#a9dcee", 18, 4.5)
			_pop(T["splash"])
		"bale":
			_stumble(o)

func _stumble(o: Dictionary) -> void:
	o["taken"] = true
	if safe > 0.0:
		return
	hearts -= 1
	safe = SAFE
	stumble = 1.2
	burst(Vector3(px, 0.6, -dist - 0.5), "#e7c98f", 16, 4.0)
	_pop(T["oops"])
	if hearts <= 0:
		_update_hud()
		_finish()
