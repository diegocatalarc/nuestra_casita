extends "res://mini.gd"
## «Remar juntos»: un bote y dos remos, uno para cada persona. 70 segundos río abajo recogiendo nenúfares.
## Quien invita (role=a, remo izquierdo) lleva la simulación y la manda; quien acepta (role=b, remo derecho) manda sus remadas.
## Un remo solo hace girar el bote; los dos a la vez lo lanzan recto y rápido.

const RUN_TIME := 70.0
const HALF := 5.2              # medio ancho navegable
const COOLDOWN := 0.36
const SYNC := 0.45             # margen para contar como «a la vez» (incluye el retraso de la red)

var T: Dictionary = {}
var role := "a"
var host := true
var solo := false              # solo pruebas: la misma ventana mueve los dos remos
var auto := false
var state := "wait"            # wait · count · run · end
var round_n := 0
var count_t := 0.0
var time_left := RUN_TIME
var run_time := RUN_TIME
var x := 0.0
var dist := 0.0
var yaw := 0.0
var turn := 0.0
var speed := 0.0
var score := 0
var best := 0
var streak := 0
var bump := 0.0
var strokes := {"a": 0, "b": 0}     # remadas de esta ronda
var last_at := {"a": -9.0, "b": -9.0}
var paired := {"a": true, "b": true} # esa remada ya se ha emparejado con la otra
var swing := {"a": 0.0, "b": 0.0}
var my_strokes := 0                 # total de la sesión (lo que se manda)
var peer_seen := false
var peer_strokes := -1
var taken: Array = []
var net_t := 0.0
var net_age := 0.0
var tgt := {"x": 0.0, "z": 0.0, "y": 0.0, "v": 0.0}
var clock := 0.0
var auto_t := 0.0

var rng := RandomNumberGenerator.new()
var drng := RandomNumberGenerator.new()
var items: Array = []               # {node, kind, x, z, i, taken}
var decos: Array = []
var item_n := 0
var next_row := 16.0
var path_x := 0.0
var next_deco := -10.0

var boat: Node3D
var oars := {}
var rowers := {}
var water: MeshInstance3D
var banks: Node3D
var hills: Node3D
var persons := {}
var foam: Array = []
var cam: Camera3D
var hud := {}
var portrait := false

const TEXTS := {
	"es": {
		"title": "Remar juntos", "left": "Tu remo: el izquierdo", "right": "Tu remo: el derecho",
		"intro": "Toca la pantalla (o pulsa espacio) para dar una remada.\nSi remáis a la vez, el bote va recto y rápido.\nSi rema solo uno, el bote gira: tu remo lo lleva hacia la %s.",
		"to_right": "derecha", "to_left": "izquierda",
		"wait": "Esperando a %s…", "score": "Flores", "time": "Tiempo", "best": "Récord",
		"sync": "¡A la vez!", "combo": "¡A la vez! ×%d", "oops": "¡Uy! -%d", "go": "¡A remar!",
		"end": "¡Llegasteis!", "result": "%d flores", "record": "¡Nuevo récord de la pareja!",
		"again": "Otra vez", "back": "Volver a la casita", "guest": "%s puede empezar otra", "mate": "Tu pareja",
	},
	"en": {
		"title": "Row together", "left": "Your oar: the left one", "right": "Your oar: the right one",
		"intro": "Tap the screen (or press space) to take a stroke.\nRow at the same time and the boat goes straight and fast.\nIf only one rows, the boat turns: your oar takes it to the %s.",
		"to_right": "right", "to_left": "left",
		"wait": "Waiting for %s…", "score": "Flowers", "time": "Time", "best": "Record",
		"sync": "Together!", "combo": "Together! ×%d", "oops": "Oops! -%d", "go": "Row!",
		"end": "You made it!", "result": "%d flowers", "record": "New couple record!",
		"again": "Again", "back": "Back home", "guest": "%s can start another one", "mate": "Your partner",
	},
}

func _ready() -> void:
	T = TEXTS.get(params.get("lang", "es"), TEXTS["es"])
	role = "b" if params.get("role", "a") == "b" else "a"
	host = role == "a"
	auto = params.get("auto", "") == "1"
	solo = params.get("solo", "") == "1"
	best = int(params.get("best", "0"))
	run_time = float(params.get("time", str(RUN_TIME)))
	time_left = run_time
	_build_world()
	_build_boat()
	_build_hud()
	_reset_river()
	_place_camera(1.0)
	Bridge.listen(_on_net, _on_look)
	Bridge.send({"event": "ready", "game": "remo"})
	if solo:
		_begin()

func mate() -> String:
	var n := str(params.get("mate", ""))
	return n if n != "" else T["mate"]

# ---------------------------------------------------------------- mundo
func _build_world() -> void:
	build_sky()
	water = strip(self, HALF * 2.0 + 2.6, preload("res://agua.gdshader"), Vector3(0, 0, -80), {"medio": HALF})
	banks = Node3D.new()
	add_child(banks)
	for sx in [-1.0, 1.0]:
		strip(banks, 70, preload("res://suelo.gdshader"), Vector3(sx * (HALF + 35.9), 0.3, -80), {"ancho": HALF + 1.7})
		var slope := strip(banks, 1.3, preload("res://suelo.gdshader"), Vector3(sx * (HALF + 0.7), 0.1, -80), {"ancho": 99.0})
		slope.rotation.z = sx * 0.36
	hills = build_mountains()
	cam = Camera3D.new()
	cam.fov = 58
	cam.far = 320.0
	add_child(cam)

func _build_boat() -> void:
	boat = Node3D.new()
	add_child(boat)
	blob(boat, 1.0).scale = Vector3(0.95, 1, 1.75)
	var body := Node3D.new()
	body.rotation.y = PI # los modelos miran a +Z y aquí se avanza hacia −Z
	body.position.y = 0.3
	body.scale = Vector3(1.22, 1.1, 1.12)
	boat.add_child(body)
	put(body, "barca", Vector3.ZERO, {"line": true})
	for k in ["a", "b"]:
		var sx := -1.0 if k == "a" else 1.0
		var p := Node3D.new()
		p.position = Vector3(sx * 0.33, 0.62, 0.12)
		boat.add_child(p)
		rowers[k] = p
		var pivot := Node3D.new()
		pivot.position = Vector3(sx * 0.82, 0.62, -0.25)
		boat.add_child(pivot)
		var oar := put(pivot, "remo", Vector3.ZERO, {"line": true, "s": 1.2})
		oar.scale.x *= sx
		oars[k] = pivot
	# flecha rosa sobre tu personaje
	hud["mark"] = part(rowers[role], cyl(0.13, 0.0, 0.22, 6), "#ff7fa6", Vector3(0, 1.05, 0))

## Llegan vuestros personajes desde la casita: cada uno a su sitio en el banco.
func _on_look(d: Dictionary) -> void:
	for k in ["a", "b"]:
		if persons.has(k) or not d.get(k) is Dictionary:
			continue
		var p = Persona.make(d[k], paint("#ffffff", 0.7, true))
		if p == null:
			continue
		p.node.rotation.y = PI
		p.node.position.y = 0.12 - p.hip_y
		rowers[k].add_child(p.node)
		persons[k] = p

# ---------------------------------------------------------------- río: igual en las dos pantallas (misma semilla, mismo orden)
func _reset_river() -> void:
	for o in items:
		o["node"].queue_free()
	items.clear()
	for d in decos:
		d.queue_free()
	decos.clear()
	rng.seed = Bridge.seed_of("remo" + str(params.get("seed", "nc")) + "-" + str(round_n))
	drng.seed = rng.seed + 7
	item_n = 0
	next_row = 16.0
	path_x = 0.0
	next_deco = -10.0
	taken.clear()

func _spawn_row() -> void:
	# el camino de flores serpentea: para seguirlo hay que dejar remar al remo adecuado
	path_x = clampf(path_x + rng.randf_range(-2.6, 2.6), -HALF + 1.2, HALF - 1.2)
	var r := rng.randf()
	_add("gold" if r < 0.12 else ("heart" if r < 0.17 else "lily"), path_x, next_row)
	if rng.randf() < 0.45 and next_row > 30.0:
		var rx := path_x + (3.2 if path_x < 0.0 else -3.2) + rng.randf_range(-0.6, 0.6)
		_add("rock" if rng.randf() < 0.6 else "log", rx, next_row + rng.randf_range(-1.0, 1.0))
	next_row += 5.0

func _add(kind: String, ix: float, z: float) -> void:
	var n := Node3D.new()
	n.position = Vector3(ix, 0.02, -z)
	add_child(n)
	match kind:
		"lily", "gold":
			put(n, "nenufar", Vector3.ZERO, {"line": true, "s": 1.2, "tint": "#ffd23a" if kind == "gold" else "#ff9cc4", "glow": 0.3 if kind == "gold" else 0.08})
		"heart":
			put(n, "corazon", Vector3(0, 0.75, 0), {"line": true, "s": 1.5, "glow": 0.25})
			blob(n, 0.3)
		"rock":
			put(n, "piedra", Vector3(0, -0.06, 0), {"line": true, "s": 1.5, "rot": z * 1.7})
			foam.append(put(n, "espuma"))
		"log":
			put(n, "tronco", Vector3(0, -0.12, 0), {"line": true, "s": 1.2, "rot": 0.35})
			foam.append(put(n, "espuma", Vector3.ZERO, {"s": 0.95}))
	items.append({"node": n, "kind": kind, "x": ix, "z": z, "i": item_n, "taken": false})
	item_n += 1

## Orillas: juncos y piedras junto al agua y, detrás, el bosque del valle.
func _spawn_deco() -> void:
	for side in [-1.0, 1.0]:
		var r := drng.randf()
		var z := -next_deco - drng.randf_range(0, 1.5)
		if r < 0.55:
			_deco("juncos", Vector3(side * (HALF + drng.randf_range(0.2, 0.7)), 0.0, z), {"rot": drng.randf_range(0, TAU), "s": drng.randf_range(0.85, 1.2)})
		elif r < 0.7:
			_deco("piedra", Vector3(side * (HALF + 0.7), 0.0, z), {"rot": drng.randf_range(0, TAU), "s": drng.randf_range(0.8, 1.3)})
		if drng.randf() < 0.55:
			var low: String = ["mata1", "mata2", "roca1", "flores", "tocon"][drng.randi_range(0, 4)]
			_deco(low, Vector3(side * (HALF + drng.randf_range(2.0, 4.2)), 0.3, z), {"rot": drng.randf_range(0, TAU), "s": drng.randf_range(0.8, 1.2), "tint": "#f8b6d0", "blob": 0.6})
		if drng.randf() < 0.7:
			var tree: String = ["roble", "olmo", "alamo", "frutal", "pino1", "pino2", "pino3"][drng.randi_range(0, 6)]
			_deco(tree, Vector3(side * (HALF + drng.randf_range(4.2, 13.0)), 0.3, z), {"rot": drng.randf_range(0, TAU), "s": drng.randf_range(1.35, 2.1), "blob": 1.0})
	if int(next_deco) % 7 == 0 and drng.randf() < 0.3:
		var q := Vector3(-16.0 if drng.randf() < 0.5 else 16.0, 0.3, -next_deco)
		var h := _deco("molino", q, {"rot": -signf(q.x) * 0.9, "s": 1.7, "blob": 1.8})
		put(h, "aspas", Vector3(0, 3.0, 1.4), {})
	next_deco += drng.randf_range(1.6, 3.0)

func _deco(name: String, pos: Vector3, o: Dictionary) -> MeshInstance3D:
	var n := put(self, name, pos, o)
	if float(o.get("blob", 0.0)) > 0.0:
		blob(n, o["blob"])
	decos.append(n)
	return n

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
	for k in ["score", "time", "best"]:
		var p := PanelContainer.new()
		p.add_theme_stylebox_override("panel", _panel_style("#fff7efe6", 18))
		p.mouse_filter = Control.MOUSE_FILTER_IGNORE
		bar.add_child(p)
		hud[k] = _label(p, 24)

	var foot := PanelContainer.new()
	foot.add_theme_stylebox_override("panel", _panel_style("#fff7efe6", 18))
	foot.mouse_filter = Control.MOUSE_FILTER_IGNORE
	foot.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	foot.grow_horizontal = Control.GROW_DIRECTION_BOTH
	foot.grow_vertical = Control.GROW_DIRECTION_BEGIN
	foot.offset_bottom = -18
	root.add_child(foot)
	_label(foot, 24, "#b0506e").text = T["left"] if role == "a" else T["right"]
	hud["foot"] = foot

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(center)
	var card := PanelContainer.new()
	card.add_theme_stylebox_override("panel", _panel_style("#fff7eff2", 28))
	card.mouse_filter = Control.MOUSE_FILTER_IGNORE
	center.add_child(card)
	hud["card"] = card
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 14)
	card.add_child(col)
	hud["title"] = _label(col, 44, "#b0506e")
	hud["title"].text = T["title"]
	hud["body"] = _label(col, 22)
	hud["body"].autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hud["body"].custom_minimum_size = Vector2(520, 0)
	hud["body"].text = T["intro"] % (T["to_right"] if role == "a" else T["to_left"])
	hud["hint"] = _label(col, 24, "#b0506e")
	hud["hint"].text = T["wait"] % mate()
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 16)
	col.add_child(row)
	hud["again"] = _button(row, T["again"], false, _begin)
	hud["back"] = _button(row, T["back"], true, func(): Bridge.send({"event": "close", "game": "remo"}))
	hud["row"] = row
	row.visible = false

	hud["big"] = _label(root, 110, "#ffffff")
	hud["big"].add_theme_color_override("font_outline_color", Color("#e88aa6"))
	hud["big"].add_theme_constant_override("outline_size", 18)
	hud["big"].set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	hud["big"].offset_top = 90
	hud["big"].visible = false
	hud["pop"] = _label(root, 38, "#ffffff")
	hud["pop"].add_theme_color_override("font_outline_color", Color("#d0607e"))
	hud["pop"].add_theme_constant_override("outline_size", 12)
	hud["pop"].set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	hud["pop"].modulate.a = 0.0
	_update_hud()

func _update_hud() -> void:
	hud["score"].text = "%s  %d" % [T["score"], score]
	hud["time"].text = "%s  %d" % [T["time"], ceili(maxf(time_left, 0.0))]
	hud["best"].text = "%s  %d" % [T["best"], best]

func _pop(text: String) -> void:
	hud["pop"].text = text
	hud["pop"].modulate.a = 1.4
	hud["pop"].offset_top = get_viewport().get_visible_rect().size.y * 0.3

# ---------------------------------------------------------------- flujo
## Empieza una ronda (solo quien invita; la otra pantalla la sigue).
func _begin() -> void:
	if not host or state == "count" or state == "run":
		return
	round_n += 1
	_start_round()

func _start_round() -> void:
	x = 0.0
	dist = 0.0
	yaw = 0.0
	turn = 0.0
	speed = 0.0
	score = 0
	streak = 0
	bump = 0.0
	time_left = run_time
	strokes = {"a": 0, "b": 0}
	last_at = {"a": -9.0, "b": -9.0}
	paired = {"a": true, "b": true}
	tgt = {"x": 0.0, "z": 0.0, "y": 0.0, "v": 0.0}
	_reset_river()
	state = "count"
	count_t = 1.0 if auto else 6.0 # da tiempo a leer cómo se rema
	hud["row"].visible = false
	hud["card"].visible = true
	hud["title"].text = T["title"]
	hud["body"].text = T["intro"] % (T["to_right"] if role == "a" else T["to_left"])
	hud["hint"].text = ""
	_update_hud()

func _finish() -> void:
	state = "end"
	time_left = 0.0
	hud["big"].visible = false
	hud["card"].visible = true
	hud["title"].text = T["end"]
	hud["body"].text = T["result"] % score
	var record := score > best
	hud["hint"].text = T["record"] if record else ("" if host else T["guest"] % mate())
	best = maxi(best, score)
	hud["row"].visible = true
	hud["again"].visible = host
	_update_hud()
	Bridge.send({"event": "done", "game": "remo", "score": score, "dist": int(dist)})

# ---------------------------------------------------------------- red
func _on_net(d: Dictionary) -> void:
	peer_seen = true
	if host:
		var n := int(d.get("n", 0))
		if peer_strokes >= 0 and n > peer_strokes and state == "run":
			_stroke("b")
		peer_strokes = n
		return
	var g := int(d.get("g", 0))
	if g == 0:
		return
	if g != round_n:
		round_n = g
		_start_round()
	count_t = float(d.get("c", 0.0)) if state == "count" else count_t
	time_left = float(d.get("t", 0.0))
	tgt = {"x": float(d.get("x", 0.0)), "z": float(d.get("z", 0.0)), "y": float(d.get("y", 0.0)), "v": float(d.get("v", 0.0))}
	net_age = 0.0
	var na := int(d.get("na", 0))
	if na > strokes["a"]:
		swing["a"] = 1.0
	strokes["a"] = na
	var s := int(d.get("s", 0))
	if s < score:
		_pop(T["oops"] % (score - s))
	score = s
	var sy := int(d.get("sy", 0))
	if sy > streak:
		_pop(T["combo"] % sy if sy > 1 else T["sync"])
	streak = sy
	for i in d.get("k", []):
		for o in items:
			if o["i"] == int(i) and not o["taken"]:
				o["taken"] = true
				o["node"].visible = o["kind"] in ["rock", "log"]
	var st := str(d.get("p", ""))
	if st == "run" and state == "count":
		_go()
	elif st == "end" and state in ["run", "count"]:
		_finish()

func _send_net() -> void:
	var d := {}
	if host:
		d = {"g": round_n, "p": state, "c": snappedf(count_t, 0.01), "t": snappedf(time_left, 0.01), "x": snappedf(x, 0.01), "z": snappedf(dist, 0.01),
			"y": snappedf(yaw, 0.001), "v": snappedf(speed, 0.01), "s": score, "na": strokes["a"], "sy": streak, "k": taken.slice(-8)}
	else:
		d = {"n": my_strokes}
	Bridge.send({"event": "net", "game": "remo", "d": d})

# ---------------------------------------------------------------- remar
func _go() -> void:
	state = "run"
	hud["card"].visible = false
	hud["big"].visible = true
	hud["big"].text = T["go"]

func _press() -> void:
	if state != "run" or clock - last_at[role] < COOLDOWN:
		return
	my_strokes += 1
	if host:
		_stroke(role)
	else: # se ve al momento; el efecto en el bote lo calcula la otra pantalla
		last_at[role] = clock
		swing[role] = 1.0

func _stroke(k: String) -> void:
	var other := "b" if k == "a" else "a"
	strokes[k] += 1
	swing[k] = 1.0
	speed += 1.25
	turn += 0.95 if k == "a" else -0.95 # el remo izquierdo empuja la proa hacia la derecha
	if not paired[other] and clock - last_at[other] < SYNC:
		paired[other] = true
		paired[k] = true
		speed += 1.1
		turn = 0.0
		yaw *= 0.7
		streak += 1
		_pop(T["combo"] % streak if streak > 1 else T["sync"])
	else:
		if not paired[k]:
			streak = 0
		paired[k] = false
	last_at[k] = clock

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		if event.keycode in [KEY_SPACE, KEY_ENTER, KEY_UP, KEY_W, KEY_LEFT, KEY_RIGHT, KEY_A, KEY_D]:
			_press()
	elif event is InputEventScreenTouch and event.pressed:
		_press()

## Piloto automático (solo pruebas): rema a compás y deja de remar el lado que alejaría de la siguiente flor.
func _autopilot(delta: float) -> void:
	auto_t -= delta
	if auto_t > 0.0:
		return
	auto_t = 0.62
	var want := 0.0
	for o in items:
		if o["z"] > dist + 2.0 and not o["taken"] and o["kind"] in ["lily", "gold", "heart"]:
			want = atan2(o["x"] - x, o["z"] - dist) - yaw
			break
	for k in (["a", "b"] if solo else [role]):
		if (k == "a" and want > -0.12) or (k == "b" and want < 0.12):
			if solo:
				_stroke(k)
			else:
				_press()

# ---------------------------------------------------------------- bucle
func _simulate(delta: float) -> void:
	time_left -= delta
	bump = maxf(0.0, bump - delta)
	speed = maxf(1.1, speed * exp(-0.62 * delta)) # la corriente siempre empuja un poco
	speed = minf(speed, 9.5)
	turn *= exp(-2.6 * delta)
	yaw = clampf(yaw + turn * delta - yaw * 0.45 * delta, -0.75, 0.75)
	x += sin(yaw) * speed * delta
	dist += cos(yaw) * speed * delta
	if absf(x) > HALF - 0.5: # orilla: rebote suave
		x = signf(x) * (HALF - 0.5)
		yaw = -signf(x) * 0.12
		turn = 0.0
		speed *= 0.6
	for o in items:
		if o["taken"] or absf(o["z"] - dist) > 1.3:
			continue
		var gap := absf(o["x"] - x)
		match o["kind"]:
			"lily", "gold", "heart":
				if gap < 1.25:
					var add: int = {"lily": 1, "gold": 3, "heart": 5}[o["kind"]]
					score += add
					o["taken"] = true
					o["node"].visible = false
					burst(o["node"].position + Vector3(0, 0.4, 0), {"lily": "#ffb3d1", "gold": "#ffe07a", "heart": "#ff8fb0"}[o["kind"]], 10)
					taken.append(o["i"])
					if add > 1:
						_pop("+%d" % add)
			_:
				if gap < 1.2 and bump <= 0.0:
					o["taken"] = true
					taken.append(o["i"])
					bump = 1.0
					burst(Vector3(o["x"], 0.2, -o["z"]), "#d9f0f7", 18, 4.5)
					speed *= 0.3
					streak = 0
					var lost := mini(2, score)
					score -= lost
					_pop(T["oops"] % lost)
	if time_left <= 0.0:
		_finish()

func _place_camera(k: float) -> void:
	var target := Vector3(x * 0.6, 5.0, -dist + 4.6) if portrait else Vector3(x * 0.6, 3.7, -dist + 5.2)
	cam.position = cam.position.lerp(target, k)
	cam.look_at(Vector3(x * 0.7, 0.3, -dist - 4.5), Vector3.UP)

func _process(delta: float) -> void:
	delta = minf(delta, 0.4 if auto else 0.1)
	clock += delta
	if host and state == "wait" and peer_seen:
		_begin()
	if state == "count":
		count_t -= delta
		hud["hint"].text = str(maxi(1, ceili(count_t)))
		if host and count_t <= 0.0:
			_go()
	if state == "run":
		if auto:
			_autopilot(delta)
		if host:
			_simulate(delta)
		else: # avanza con la última velocidad conocida y se corrige con suavidad
			net_age = minf(net_age + delta, 0.6)
			var q := minf(1.0, delta * 9.0)
			yaw = lerpf(yaw, tgt["y"], q)
			x = lerpf(x, tgt["x"] + sin(tgt["y"]) * tgt["v"] * net_age, q)
			dist = maxf(dist, lerpf(dist, tgt["z"] + cos(tgt["y"]) * tgt["v"] * net_age, q))
		if run_time - time_left > 1.2:
			hud["big"].visible = false
		_update_hud()
	net_t -= delta
	if net_t <= 0.0:
		net_t = 0.1
		_send_net()
	_draw_scene(delta)

func _draw_scene(delta: float) -> void:
	if hud["pop"].modulate.a > 0.0:
		hud["pop"].modulate.a = maxf(0.0, hud["pop"].modulate.a - delta * 1.3)
		hud["pop"].offset_top -= delta * 40.0
	boat.position = Vector3(x, sin(clock * 1.8) * 0.03, -dist)
	boat.rotation = Vector3(sin(clock * 1.4) * 0.02, -yaw, sin(clock * 1.1) * 0.025 + (sin(clock * 30.0) * 0.06 if bump > 0.6 else 0.0))
	hud["mark"].position.y = 1.12 + sin(clock * 4.0) * 0.06
	for k in ["a", "b"]:
		var sx := -1.0 if k == "a" else 1.0
		swing[k] = maxf(0.0, swing[k] - delta * 2.4)
		var p: float = 1.0 - swing[k] # 0 → 1 a lo largo de la remada
		var active: bool = swing[k] > 0.0
		# pala delante → dentro del agua → atrás → vuelve por el aire
		oars[k].rotation = Vector3(0, sx * (cos(p * TAU) * 0.55 if active else 0.3), sx * ((-0.42 if p < 0.55 else 0.12) if active else -0.16))
		if persons.has(k): # el remo izquierdo lo lleva quien se sienta a la izquierda (mirando a proa)
			persons[k].row(1.0 if k == "a" else -1.0, p, active)
	bend(dist * 0.8, -0.0008)
	water.position.z = snappedf(-dist, 3.0) - 80.0
	banks.position.z = snappedf(-dist, 3.0)
	hills.position = Vector3(-sin(dist * 0.8 / 60.0) * 26.0, 0, -dist)
	for i in range(foam.size() - 1, -1, -1):
		if is_instance_valid(foam[i]):
			foam[i].scale = Vector3.ONE * (1.0 + 0.06 * sin(clock * 2.2 + i))
		else:
			foam.remove_at(i)
	while next_row < dist + 70.0:
		_spawn_row()
	while next_deco < dist + 75.0:
		_spawn_deco()
	for i in range(decos.size() - 1, -1, -1):
		if decos[i].position.z > -dist + 10.0:
			decos[i].queue_free()
			decos.remove_at(i)
	for i in range(items.size() - 1, -1, -1):
		var n: Node3D = items[i]["node"]
		if items[i]["kind"] in ["lily", "gold", "heart"]:
			n.rotation.y = clock * 0.6 + items[i]["z"]
		if n.position.z > -dist + 12.0:
			n.queue_free()
			items.remove_at(i)
	var vs := get_viewport().get_visible_rect().size
	portrait = vs.x < vs.y
	hud["best"].get_parent().visible = not portrait
	cam.keep_aspect = Camera3D.KEEP_WIDTH if portrait else Camera3D.KEEP_HEIGHT
	cam.fov = 60.0 if portrait else 56.0
	_place_camera(minf(1.0, delta * 6.0))
