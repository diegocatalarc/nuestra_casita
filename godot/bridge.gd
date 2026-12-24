extends RefCounted
## Puente con la página que contiene el minijuego (Nuestra Casita): parámetros por URL y resultados por postMessage.

static func params() -> Dictionary:
	var out := {}
	var q := ""
	if OS.has_feature("web"):
		q = str(JavaScriptBridge.eval("window.location.search", true))
	else:
		for a in OS.get_cmdline_user_args():
			q += "&" + a
	q = q.trim_prefix("?")
	for pair in q.split("&", false):
		var kv := pair.split("=", true, 1)
		if kv.size() == 2:
			out[kv[0].uri_decode()] = kv[1].uri_decode()
	return out

## Envía un mensaje a la página contenedora ({type:'nc-mini', ...}).
static func send(data: Dictionary) -> void:
	data["type"] = "nc-mini"
	var js := JSON.stringify(data)
	if OS.has_feature("web"):
		JavaScriptBridge.eval("window.parent && window.parent !== window && window.parent.postMessage(%s, '*')" % js, true)
	else:
		print("NC_MINI ", js)

## Semilla entera a partir de un texto (misma pista para las dos personas el mismo día).
static func seed_of(text: String) -> int:
	var h := 2166136261
	for c in text.to_utf8_buffer():
		h = ((h ^ c) * 16777619) & 0x7fffffff
	return h
