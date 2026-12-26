shader_type spatial;
render_mode world_vertex_coords, unshaded, blend_mix, shadows_disabled, depth_draw_never;
#include "res://curva.gdshaderinc"
void vertex() { VERTEX = doblar(VERTEX, CAMERA_POSITION_WORLD); }
void fragment() { ALBEDO = vec3(0.12, 0.09, 0.14); ALPHA = 0.34 * (1.0 - smoothstep(0.55, 1.0, length(UV - 0.5) * 2.0)); }
