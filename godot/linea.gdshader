shader_type spatial;
// Contorno marrón de grosor casi constante en pantalla (casco invertido).
render_mode world_vertex_coords, unshaded, cull_front, shadows_disabled;
#include "res://curva.gdshaderinc"
uniform float grosor = 0.0021;
void vertex() {
	float d = distance(CAMERA_POSITION_WORLD, VERTEX);
	VERTEX = doblar(VERTEX + normalize(NORMAL) * d * grosor, CAMERA_POSITION_WORLD);
}
void fragment() { ALBEDO = vec3(0.29, 0.18, 0.15); }
