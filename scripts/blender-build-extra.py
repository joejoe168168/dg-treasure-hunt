"""
Blender 4.2 LTS Builder — Part 2:
  • 7 Authentic Hong Kong Vehicles (.glb):
      hk-taxi, kmb-bus, hk-minibus-red, hk-minibus-green,
      private-car-white, private-car-blue, ding-ding-tram
  • 10 Additional District Landmarks (.glb):
      chungking-mansions, isquare, harbour-city, fruit-market,
      hkmoa, m-plus, science-museum, jardine-house,
      court-final-appeal, hkcec
  • 4 Modular 3D Hong Kong Street-Block Building Archetypes (.glb):
      hk-tonglau, hk-composite-a, hk-composite-b, hk-ginza-tower
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Matrix

sys.path.insert(0, os.path.dirname(__file__))
from importlib import import_module
base = import_module("blender-build-hk")

reset_scene = base.reset_scene
make_mat = base.make_mat
t2b_pos = base.t2b_pos
link_mesh_obj = base.link_mesh_obj
add_box = base.add_box
add_prism_points = base.add_prism_points
add_cyl = base.add_cyl
add_dome = base.add_dome
add_arch_facade = base.add_arch_facade
add_window_grid = base.add_window_grid

PUBLIC_ASSETS = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "assets"))


def export_asset(rel_from_assets):
    out_path = os.path.join(PUBLIC_ASSETS, rel_from_assets)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    groups = {}
    for obj in list(bpy.context.scene.objects):
        if obj.type == 'MESH' and obj.data.materials:
            m = obj.data.materials[0]
            groups.setdefault(m.name, []).append(obj)
    for mname, objs in groups.items():
        if len(objs) > 1:
            bpy.ops.object.select_all(action='DESELECT')
            for o in objs:
                o.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]
            bpy.ops.object.join()
            objs[0].name = f"batch_{mname}"
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
    )
    kb = os.path.getsize(out_path) / 1024.0
    dc = sum(1 for o in bpy.context.scene.objects if o.type == 'MESH')
    polys = sum(len(o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH')
    print(f"  [GLB] {rel_from_assets:<44} | {dc} draws | {polys:4d} polys | {kb:5.1f} KB")


def add_wheel_pair(y_r, z_pos, half_track, tire_mat, rim_mat, width=0.26):
    for sx in (-1, 1):
        add_cyl(sx * half_track, y_r, z_pos, y_r, y_r, width, 14, tire_mat, rot_z=math.pi / 2, smooth=True)
        add_cyl(sx * (half_track + 0.02), y_r, z_pos, y_r * 0.56, y_r * 0.56, width * 0.92, 10, rim_mat, rot_z=math.pi / 2)


# ==============================================================================
# PART A: 7 AUTHENTIC HONG KONG VEHICLES (Front = +Z in Three.js!)
# ==============================================================================
def build_hk_taxi():
    reset_scene()
    red = make_mat("tx_red", "#cf2228", roughness=0.24, metallic=0.25)
    silver = make_mat("tx_silver", "#e6eaef", roughness=0.26, metallic=0.45)
    glass = make_mat("tx_glass", "#1b2e42", roughness=0.10, metallic=0.75)
    tire = make_mat("tx_tire", "#181a1f", roughness=0.82)
    head_glow = make_mat("tx_head", "#fff6cf", roughness=0.15, emissive_hex="#fff0b8", emissive_strength=0.9)
    tail_glow = make_mat("tx_tail", "#ff3028", roughness=0.2, emissive_hex="#ff2a22", emissive_strength=0.8)

    # Lower sculpted Toyota Crown Comfort sedan body + bumpers
    add_box(0, 0.56, 0, 1.88, 0.58, 4.35, red, bevel=0.08)
    add_box(0, 0.36, 2.18, 1.92, 0.24, 0.22, silver, bevel=0.04)
    add_box(0, 0.36, -2.18, 1.92, 0.24, 0.22, silver, bevel=0.04)
    # Tapered Silver-White Cabin Greenhouse (sloped windshield & C-pillar!)
    pts_b = [(-0.88, -1.18), (0.88, -1.18), (0.88, 0.95), (-0.88, 0.95)]
    pts_t = [(-0.76, -0.82), (0.76, -0.82), (0.76, 0.52), (-0.76, 0.52)]
    add_prism_points(pts_b, pts_t, 0.84, 1.44, silver)
    # Dark tinted front/rear windshields & side windows
    pts_wb = [(-0.82, -1.14), (0.82, -1.14), (0.82, 0.92), (-0.82, 0.92)]
    pts_wt = [(-0.72, -0.78), (0.72, -0.78), (0.72, 0.48), (-0.72, 0.48)]
    add_prism_points(pts_wb, pts_wt, 0.87, 1.38, glass)
    add_box(0, 1.44, -0.15, 1.50, 0.06, 1.28, silver, bevel=0.02)
    # Iconic illuminated rooftop "TAXI 的士" sign + chrome grille + round headlamps + taillights
    add_box(0, 1.56, 0.08, 0.68, 0.20, 0.26, head_glow, bevel=0.04)
    add_box(0, 0.58, 2.19, 0.92, 0.26, 0.06, silver)
    for sx in (-0.64, 0.64):
        add_box(sx, 0.60, 2.19, 0.34, 0.20, 0.08, head_glow)
        add_box(sx, 0.62, -2.19, 0.38, 0.20, 0.08, tail_glow)
        add_box(sx * 1.48, 0.92, 0.62, 0.14, 0.10, 0.18, silver)  # Side mirrors
    add_wheel_pair(0.32, 1.32, 0.88, tire, silver)
    add_wheel_pair(0.32, -1.30, 0.88, tire, silver)
    export_asset("vehicles/hk-taxi.glb")


def build_private_car(variant_name, body_hex):
    reset_scene()
    body_m = make_mat(f"car_{variant_name}", body_hex, roughness=0.18, metallic=0.55)
    glass = make_mat("car_glass", "#162638", roughness=0.08, metallic=0.82)
    silver = make_mat("car_rim", "#dce2ec", roughness=0.22, metallic=0.75)
    tire = make_mat("car_tire", "#17191e", roughness=0.82)
    led_f = make_mat("car_ledf", "#eef8ff", roughness=0.15, emissive_hex="#d8f2ff", emissive_strength=0.95)
    led_r = make_mat("car_ledr", "#ff2c38", roughness=0.2, emissive_hex="#ff2430", emissive_strength=0.85)

    # Sleek modern fastback EV / sedan silhouette
    add_box(0, 0.52, 0, 1.94, 0.54, 4.45, body_m, bevel=0.12)
    pts_b = [(-0.86, -1.45), (0.86, -1.45), (0.86, 0.95), (-0.86, 0.95)]
    pts_t = [(-0.72, -0.75), (0.72, -0.75), (0.72, 0.28), (-0.72, 0.28)]
    add_prism_points(pts_b, pts_t, 0.78, 1.36, glass)
    # Body-colored A/C pillars
    for sx in (-0.78, 0.78):
        add_box(sx, 1.06, -0.25, 0.08, 0.50, 1.55, body_m)
        add_box(sx * 1.24, 0.86, 0.55, 0.14, 0.09, 0.18, body_m)
    # Full-width LED lightbars
    add_box(0, 0.62, 2.22, 1.68, 0.09, 0.08, led_f)
    add_box(0, 0.68, -2.22, 1.72, 0.09, 0.08, led_r)
    add_wheel_pair(0.33, 1.36, 0.90, tire, silver)
    add_wheel_pair(0.33, -1.36, 0.90, tire, silver)
    export_asset(f"vehicles/private-car-{variant_name}.glb")


def build_hk_minibus(variant_name, roof_hex):
    reset_scene()
    cream = make_mat("mb_cream", "#f5efe0", roughness=0.38)
    roof = make_mat(f"mb_roof_{variant_name}", roof_hex, roughness=0.34, metallic=0.15)
    glass = make_mat("mb_glass", "#1c344a", roughness=0.12, metallic=0.72)
    tire = make_mat("mb_tire", "#181a1f", roughness=0.82)
    silver = make_mat("mb_silver", "#dce0e8", roughness=0.28, metallic=0.65)
    sign_glow = make_mat("mb_sign", "#ffe89e", roughness=0.2, emissive_hex="#ffd875", emissive_strength=0.85)

    # Iconic 19-seat Toyota Coaster HK Public Light Bus
    add_box(0, 1.05, 0, 2.08, 1.38, 5.45, cream, bevel=0.12)
    add_box(0, 1.92, -0.05, 2.04, 0.56, 5.25, roof, bevel=0.12)
    # Tinted wraparound passenger window band + sloped front windshield
    add_box(0, 1.48, -0.05, 2.11, 0.58, 4.75, glass)
    add_box(0, 1.48, 2.68, 1.88, 0.62, 0.12, glass)
    # Illuminated destination route box above windshield ("旺角 $6.5" / "尖沙咀")
    add_box(0, 1.98, 2.66, 1.18, 0.24, 0.10, sign_glow)
    # Rooftop AC unit + headlights + grille
    add_box(0, 2.26, -0.4, 1.15, 0.18, 1.8, cream, bevel=0.04)
    add_box(0, 0.62, 2.74, 1.25, 0.24, 0.06, silver)
    for sx in (-0.72, 0.72):
        add_box(sx, 0.66, 2.74, 0.30, 0.20, 0.08, sign_glow)
    add_wheel_pair(0.36, 1.78, 0.96, tire, silver)
    add_wheel_pair(0.36, -1.72, 0.96, tire, silver)
    export_asset(f"vehicles/hk-minibus-{variant_name}.glb")


def build_kmb_bus():
    reset_scene()
    kmb_red = make_mat("kmb_red", "#c81f2d", roughness=0.28, metallic=0.28)
    gold_band = make_mat("kmb_gold", "#e5cfa4", roughness=0.32, metallic=0.42)
    glass = make_mat("kmb_glass", "#162d42", roughness=0.10, metallic=0.78)
    warm_int = make_mat("kmb_led", "#ffdf88", roughness=0.2, emissive_hex="#ffd268", emissive_strength=0.9)
    tire = make_mat("kmb_tire", "#181a1f", roughness=0.82)
    silver = make_mat("kmb_silver", "#dce2ea", roughness=0.25, metallic=0.72)

    # Alexander Dennis Enviro500 MMC 3-Axle HK Double-Decker!
    add_box(0, 2.18, 0, 2.48, 3.68, 8.6, kmb_red, bevel=0.14)
    add_box(0, 2.22, 0, 2.52, 0.34, 8.64, gold_band)
    # Upper & Lower Panoramic Tinted Windows
    add_box(0, 3.22, 0.08, 2.53, 0.82, 7.85, glass)
    add_box(0, 1.32, -0.15, 2.53, 0.82, 7.25, glass)
    # Front Upper & Lower Panoramic Windshields + Illuminated Route Display ("1A 尖沙咀碼頭")
    add_box(0, 3.22, 4.28, 2.26, 0.86, 0.12, glass)
    add_box(0, 1.38, 4.28, 2.24, 0.92, 0.12, glass)
    add_box(0, 2.32, 4.30, 1.56, 0.32, 0.10, warm_int)
    # Iconic HK Double-Decker "Bus Ears" (Yellow/Red Side Mirrors) & Upper Tree-Guard Bar + AC Pod
    add_box(0, 4.10, -0.8, 1.85, 0.22, 3.6, silver, bevel=0.05)
    for sx in (-1.34, 1.34):
        add_box(sx, 2.05, 4.15, 0.14, 0.42, 0.18, gold_band)
    for sx in (-0.88, 0.88):
        add_box(sx, 0.65, 4.31, 0.36, 0.18, 0.08, warm_int)
    # 3 Axles (6 Wheels — signature HK 12m Enviro500!)
    add_wheel_pair(0.46, 2.75, 1.14, tire, silver, 0.30)
    add_wheel_pair(0.46, -1.55, 1.14, tire, silver, 0.30)
    add_wheel_pair(0.46, -2.85, 1.14, tire, silver, 0.30)
    export_asset("vehicles/kmb-bus.glb")


def build_ding_ding_tram():
    reset_scene()
    green = make_mat("tr_green", "#19663f", roughness=0.36)
    cream = make_mat("tr_cream", "#f4efe0", roughness=0.42)
    teak = make_mat("tr_teak", "#6e4628", roughness=0.65)
    win_glow = make_mat("tr_win", "#ffe8ad", roughness=0.22, emissive_hex="#ffd880", emissive_strength=0.55)
    steel = make_mat("tr_steel", "#585e68", roughness=0.45, metallic=0.65)

    # Narrow Vintage HK Double-Decker Heritage Tramcar
    add_box(0, 2.22, 0, 1.98, 3.75, 7.8, green, bevel=0.10)
    add_box(0, 2.22, 0, 2.04, 0.38, 7.86, cream)
    add_box(0, 4.16, 0, 1.72, 0.18, 7.2, teak)
    # Upper & Lower Teak-Framed Windows
    add_window_grid(1.01, 0, 6.8, 2.55, 3.75, 7, 1, win_glow, cream, normal_dir=(1, 0))
    add_window_grid(-1.01, 0, 6.8, 2.55, 3.75, 7, 1, win_glow, cream, normal_dir=(-1, 0))
    add_window_grid(1.01, 0, 6.4, 0.95, 1.95, 6, 1, win_glow, cream, normal_dir=(1, 0))
    add_window_grid(-1.01, 0, 6.4, 0.95, 1.95, 6, 1, win_glow, cream, normal_dir=(-1, 0))
    # Front/Rear Brass Headlamps + Destination Blind + Trolley Pole
    for sz in (-1, 1):
        add_cyl(0, 0.85, sz * 3.94, 0.18, 0.18, 0.12, 12, win_glow, rot_x=math.pi / 2)
        add_box(0, 2.22, sz * 3.94, 1.15, 0.28, 0.08, win_glow)
        add_box(0, 0.34, sz * 3.85, 1.75, 0.20, 0.22, steel)
    add_cyl(0, 4.95, -0.4, 0.04, 0.03, 1.9, 6, steel, rot_x=-0.48)
    add_wheel_pair(0.34, 2.1, 0.84, steel, cream, 0.20)
    add_wheel_pair(0.34, -2.1, 0.84, steel, cream, 0.20)
    export_asset("vehicles/ding-ding-tram.glb")


# ==============================================================================
# PART B: 10 MORE ICONIC HONG KONG LANDMARK .GLBs
# ==============================================================================
def build_chungking_mansions():
    reset_scene()
    mosaic = make_mat("ck_wall", "#8f7e6a", roughness=0.78)
    podium = make_mat("ck_pod", "#3d352e", roughness=0.68)
    arcade = make_mat("ck_arc", "#ffe6a8", roughness=0.22, emissive_hex="#ffc966", emissive_strength=0.75)
    win = make_mat("ck_win", "#243448", roughness=0.25, metallic=0.4)
    neon_a = make_mat("ck_na", "#ff6848", roughness=0.25, emissive_hex="#ff5c38", emissive_strength=0.8)
    neon_b = make_mat("ck_nb", "#4cb8ff", roughness=0.25, emissive_hex="#4cb8ff", emissive_strength=0.8)

    # Bustling 3-Storey Retail Podium + Glowing Nathan Rd Entrance Arcade (-Z front when rotated PI, or +Z!)
    add_box(0, 3.2, 0, 21.8, 6.4, 14.2, podium, bevel=0.08)
    add_box(0, 1.9, -7.15, 18.6, 3.4, 0.25, arcade)
    add_box(10.95, 1.9, 0, 0.25, 3.4, 11.8, arcade)
    # 5 Signature Stepped Brutalist Residential Blocks (A, B, C, D, E) with lightwells!
    for i in range(5):
        bx = -8.4 + i * 4.2
        bh = 27.0 + (i % 2) * 2.5
        add_box(bx, 6.4 + bh * 0.5, 0.5, 3.65, bh, 11.4, mosaic, bevel=0.06)
        add_window_grid(bx, -5.22, 3.0, 7.8, 6.0 + bh, 2, 7, arcade if i % 2 == 0 else win, normal_dir=(0, -1))
        add_window_grid(bx, 6.22, 3.0, 7.8, 6.0 + bh, 2, 7, win, normal_dir=(0, 1))
    # Horizontal LED & Guesthouse Sign Bands across Podium Facade
    for idx, sx in enumerate((-7.5, -2.5, 2.5, 7.5)):
        add_box(sx, 4.9, -7.22, 3.8, 1.1, 0.22, neon_a if idx % 2 == 0 else neon_b)
    export_asset("landmarks/chungking-mansions/chungking-mansions.glb")


def build_isquare():
    reset_scene()
    glass = make_mat("isq_glass", "#173858", roughness=0.12, metallic=0.80, emissive_hex="#4ca4e0", emissive_strength=0.30)
    silver = make_mat("isq_frame", "#cfd8e4", roughness=0.28, metallic=0.72)
    tube = make_mat("isq_tube", "#68f2e8", roughness=0.18, emissive_hex="#4ce8dc", emissive_strength=0.9)
    accent = make_mat("isq_acc", "#ff6884", roughness=0.25, emissive_hex="#ff5a78", emissive_strength=0.8)

    add_box(0, 5.2, 0, 17.2, 10.4, 16.2, glass, bevel=0.14)
    add_box(-1.0, 17.6, 0.6, 13.4, 14.4, 12.4, glass, bevel=0.14)
    add_box(1.4, 32.8, -0.9, 10.8, 16.0, 10.4, glass, bevel=0.14)
    for y in (10.4, 24.8, 40.8):
        add_box(0 if y < 12 else (1.4 if y > 30 else -1.0), y, 0, 14.2 if y < 28 else 11.4, 0.55, 13.2 if y < 28 else 11.0, silver)
    # Iconic Exterior Express Glass Escalator Tube!
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(1.1, 1.3, 12.5), verts=bm.verts)
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(-0.44, 3, 'Y'), verts=bm.verts)
    bmesh.ops.translate(bm, vec=t2b_pos(6.8, 9.2, 4.2), verts=bm.verts)
    link_mesh_obj("isq_esc", bm, tube)
    for ry in (13.0, 18.5, 23.0):
        add_box(-1.0, ry, 6.9, 12.8, 0.85, 0.22, accent if ry != 18.5 else tube)
    export_asset("landmarks/isquare/isquare.glb")


def build_harbour_city():
    reset_scene()
    travertine = make_mat("hc_stone", "#e4ddd0", roughness=0.58)
    curtain = make_mat("hc_glass", "#244868", roughness=0.14, metallic=0.78, emissive_hex="#5ca8dc", emissive_strength=0.32)
    lux_glow = make_mat("hc_lux", "#fff0c4", roughness=0.18, metallic=0.4, emissive_hex="#ffd984", emissive_strength=0.75)
    bronze = make_mat("hc_bronze", "#8c6b42", roughness=0.28, metallic=0.76)

    # 78m Canton Road Flagship Luxury Mall + Office Towers rising above!
    add_box(0, 7.2, 0, 17.6, 14.4, 76.0, curtain, bevel=0.15)
    add_box(0, 2.8, 0, 18.4, 5.6, 76.6, travertine, bevel=0.08)
    # 5 Double-Height Luxury Brand Flagship Pavilions facing Canton Road (+X)!
    for z in (-28, -14, 0, 14, 28):
        add_box(9.4, 3.6, z, 1.2, 6.4, 10.8, lux_glow)
        add_box(9.8, 7.0, z, 1.8, 0.38, 11.4, bronze)
    # Twin Gateway / Wharf Office Towers rising above Harbour City
    for tz in (-20, 20):
        add_box(-1.5, 23.0, tz, 13.5, 18.0, 16.0, curtain, bevel=0.14)
        add_box(-1.5, 32.2, tz, 14.0, 0.6, 16.5, travertine)
    export_asset("landmarks/harbour-city/harbour-city.glb")


def build_fruit_market():
    reset_scene()
    stucco = make_mat("fm_stucco", "#e6d8bc", roughness=0.80)
    tin_green = make_mat("fm_roof", "#2d6850", roughness=0.48, metallic=0.25)
    red_brick = make_mat("fm_brick", "#9c3b2c", roughness=0.78)
    crate_orange = make_mat("fm_orange", "#ff9228", roughness=0.55)
    crate_gold = make_mat("fm_gold", "#ffd23c", roughness=0.55)

    # 3 Pre-War 1913 Wholesale Market Gable Sheds with Ornamental Stone Pediments!
    for i in range(3):
        cx = -6.4 + i * 6.4
        add_box(cx, 2.7, 0, 6.0, 5.4, 12.2, stucco, bevel=0.05)
        pts_b = [(cx - 3.2, -6.3), (cx + 3.2, -6.3), (cx + 3.2, 6.3), (cx - 3.2, 6.3)]
        pts_t = [(cx - 0.15, -6.3), (cx + 0.15, -6.3), (cx + 0.15, 6.3), (cx - 0.15, 6.3)]
        add_prism_points(pts_b, pts_t, 5.4, 7.3, tin_green)
        # Decorative 1913 Pediment Tablet over front entrance
        add_box(cx, 5.8, 6.2, 3.2, 1.2, 0.35, stucco)
        add_box(cx, 1.8, 6.15, 3.4, 3.0, 0.22, tin_green)
    # Colorful stacked fruit crates along street frontage
    for i in range(8):
        add_box(-7.4 + i * 2.1, 0.45, 6.9, 1.4, 0.9, 1.1, crate_orange if i % 2 == 0 else crate_gold)
    # Adjacent 1895 Engineer's Office Red Brick Pumping Station (-Z)
    add_box(0, 3.8, -13.0, 8.6, 7.6, 7.6, red_brick, bevel=0.06)
    add_arch_facade(0, 0.2, -9.12, 6.8, 3.4, 0.35, 3, stucco, facing_z=True)
    pts_rb = [(-4.6, -17.1), (4.6, -17.1), (4.6, -8.9), (-4.6, -8.9)]
    pts_rt = [(-1.2, -13.1), (1.2, -13.1), (1.2, -12.9), (-1.2, -12.9)]
    add_prism_points(pts_rb, pts_rt, 7.6, 9.8, tin_green)
    export_asset("landmarks/fruit-market/fruit-market.glb")


def build_hkmoa():
    reset_scene()
    wave_grey = make_mat("moa_grey", "#8e96a0", roughness=0.45, metallic=0.28)
    bronze = make_mat("moa_bronze", "#9c7042", roughness=0.28, metallic=0.72)
    glass = make_mat("moa_glass", "#1b445c", roughness=0.12, metallic=0.80, emissive_hex="#68c4f0", emissive_strength=0.42)

    add_box(0, 1.9, 0, 14.4, 3.8, 11.2, glass)
    add_box(0, 6.0, 0, 15.2, 4.6, 11.0, wave_grey, bevel=0.08)
    add_box(0, 9.9, 0, 15.8, 3.2, 11.8, glass, bevel=0.06)
    add_box(0, 11.65, 0, 16.2, 0.35, 12.2, bronze)
    for fx in range(-7, 8):
        add_box(fx, 6.0, -5.62, 0.18, 4.5, 0.36, bronze)
        add_box(fx, 6.0, 5.62, 0.18, 4.5, 0.36, bronze)
    export_asset("landmarks/hkmoa/hkmoa.glb")


def build_m_plus():
    reset_scene()
    ceramic = make_mat("mp_tile", "#2d3b38", roughness=0.38, metallic=0.35)
    podium = make_mat("mp_conc", "#9da2a8", roughness=0.72)
    led = make_mat("mp_led", "#204868", roughness=0.16, metallic=0.65, emissive_hex="#5ec4ff", emissive_strength=0.55)

    # Herzog & de Meuron Iconic Inverted-T Podium + Ultra-Slim Media Facade Slab!
    add_box(0, 2.6, 0, 17.8, 5.2, 15.8, podium, bevel=0.10)
    add_box(0, 18.5, 0, 3.6, 26.8, 14.8, ceramic, bevel=0.08)
    add_window_grid(1.85, 0, 13.6, 6.2, 30.5, 8, 10, led, normal_dir=(1, 0))
    add_window_grid(-1.85, 0, 13.6, 6.2, 30.5, 8, 10, led, normal_dir=(-1, 0))
    export_asset("landmarks/m-plus/m-plus.glb")


def build_science_museum():
    reset_scene()
    pink = make_mat("scm_pink", "#d9a29c", roughness=0.62)
    slate = make_mat("scm_slate", "#4e586a", roughness=0.52)
    cone_red = make_mat("scm_red", "#c4423b", roughness=0.45)
    energy = make_mat("scm_eng", "#ff9428", roughness=0.22, metallic=0.65, emissive_hex="#ff7c18", emissive_strength=0.75)

    add_box(0, 5.4, -4.0, 14.0, 10.8, 15.8, pink, bevel=0.10)
    add_box(-1.4, 4.4, 9.2, 12.0, 8.8, 10.8, slate, bevel=0.10)
    add_cyl(-2.8, 12.8, -4.0, 4.2, 0.15, 4.0, 18, cone_red, smooth=True)
    # 22m Energy Machine Twin-Tower Kinetic Sculpture in Forecourt!
    for sz in (-5.6, -2.4):
        add_cyl(-8.2, 4.5, sz, 0.18, 0.16, 9.0, 10, slate)
    add_box(-8.2, 8.6, -4.0, 0.35, 0.35, 3.6, slate)
    add_dome(-8.2, 6.8, -4.0, 0.9, 0.9, 0.9, 14, 6, energy)
    add_dome(-8.2, 6.8, -4.0, 0.9, -0.9, 0.9, 14, 6, energy)
    export_asset("landmarks/science-museum/science-museum.glb")


def build_jardine_house():
    reset_scene()
    silver = make_mat("jh_silver", "#ece9e0", roughness=0.38, metallic=0.45)
    dark_win = make_mat("jh_win", "#1f4262", roughness=0.14, metallic=0.78)
    lit_win = make_mat("jh_lit", "#ffe08c", roughness=0.2, emissive_hex="#ffd270", emissive_strength=0.65)

    add_box(0, 29.0, 0, 13.8, 58.0, 13.8, silver, bevel=0.12)
    # Signature 3D Circular Porthole Windows on North (-Z) & South (+Z) & East/West!
    for row in range(12):
        wy = 5.5 + row * 4.3
        for col in range(5):
            wx = -4.8 + col * 2.4
            m = lit_win if (row * 3 + col) % 4 == 0 else dark_win
            add_cyl(wx, wy, -6.94, 0.72, 0.72, 0.12, 12, m, rot_x=math.pi / 2)
            add_cyl(wx, wy, 6.94, 0.72, 0.72, 0.12, 12, m, rot_x=math.pi / 2)
            add_cyl(-6.94, wy, wx, 0.72, 0.72, 0.12, 12, m, rot_z=math.pi / 2)
            add_cyl(6.94, wy, wx, 0.72, 0.72, 0.12, 12, m, rot_z=math.pi / 2)
    export_asset("landmarks/jardine-house/jardine-house.glb")


def build_court_final_appeal():
    reset_scene()
    granite = make_mat("cfa_granite", "#ddd6c8", roughness=0.64)
    col_stone = make_mat("cfa_col", "#f2ede2", roughness=0.55)
    copper = make_mat("cfa_dome", "#467062", roughness=0.42, metallic=0.35)
    gold = make_mat("cfa_gold", "#e8be54", roughness=0.28, metallic=0.78)

    add_box(0, 0.55, 0, 16.6, 1.1, 11.8, granite)
    add_box(0, 5.4, 0, 15.4, 8.8, 10.4, granite, bevel=0.08)
    # Ionic Colonnade on North (-Z) & South (+Z) Elevations
    for cx in (-6.4, -3.8, -1.3, 1.3, 3.8, 6.4):
        add_cyl(cx, 5.2, -5.55, 0.34, 0.30, 8.2, 12, col_stone, smooth=True)
        add_cyl(cx, 5.2, 5.55, 0.34, 0.30, 8.2, 12, col_stone, smooth=True)
    # Classical Triangular Pediment + Tudor Copper Dome + Themis Statue Finial!
    pts_b = [(-5.2, -5.9), (5.2, -5.9), (5.2, -4.8), (-5.2, -4.8)]
    pts_t = [(-0.2, -5.9), (0.2, -5.9), (0.2, -4.8), (-0.2, -4.8)]
    add_prism_points(pts_b, pts_t, 9.8, 12.1, col_stone)
    add_dome(0, 9.8, 0, 3.6, 3.4, 3.6, 20, 8, copper, smooth=True)
    add_cyl(0, 13.7, 0, 0.18, 0.08, 1.1, 8, gold)
    export_asset("landmarks/court-final-appeal/court-final-appeal.glb")


def build_hkcec():
    reset_scene()
    silver = make_mat("cec_wing", "#dce4ee", roughness=0.20, metallic=0.84)
    glass = make_mat("cec_glass", "#174262", roughness=0.12, metallic=0.80, emissive_hex="#62baf2", emissive_strength=0.38)
    granite = make_mat("cec_base", "#b8bec8", roughness=0.68)

    add_box(0, 0.6, 0, 22.8, 1.2, 16.6, granite)
    add_box(0, 5.2, 0, 21.4, 8.4, 15.2, glass, bevel=0.14)
    # 3 Soaring Curved Aluminum Bird-Wing Roofs jutting toward Victoria Harbour (-Z)!
    for tier in range(3):
        bm = bmesh.new()
        nx, nz = 16, 8
        grid = []
        w_span = 11.4 - tier * 1.3
        y_base = 8.4 + tier * 2.3
        z0 = -8.2 + tier * 2.2
        for ix in range(nx + 1):
            u = (ix / nx) * 2.0 - 1.0
            x = u * w_span
            row = []
            for iz in range(nz + 1):
                v = iz / nz
                z = z0 + v * 7.5
                arch = math.cos(u * math.pi * 0.5) * 2.4 + math.sin(v * math.pi) * 0.8
                row.append(bm.verts.new(t2b_pos(x, y_base + arch, z)))
            grid.append(row)
        for ix in range(nx):
            for iz in range(nz):
                bm.faces.new([grid[ix][iz], grid[ix + 1][iz], grid[ix + 1][iz + 1], grid[ix][iz + 1]])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        link_mesh_obj(f"cec_wing_{tier}", bm, silver, smooth=True)
    export_asset("landmarks/hkcec/hkcec.glb")


# ==============================================================================
# PART C: 4 MODULAR 3D HONG KONG STREET-BLOCK BUILDING ARCHETYPES (.GLB)
# Normalized to 10m x 10m footprint (scaled cleanly per lot in world.js!)
# ==============================================================================
def build_modular_hk_buildings():
    # 1) Post-War Cantonese Shophouse Tong Lau (戰後騎樓唐樓, ~18m tall)
    reset_scene()
    ochre = make_mat("tl_ochre", "#dfd0b4", roughness=0.74)
    balc = make_mat("tl_balc", "#4d6658", roughness=0.62)
    shop = make_mat("tl_shop", "#ffe5a4", roughness=0.22, emissive_hex="#ffc966", emissive_strength=0.65)
    roof = make_mat("tl_roof", "#7d828a", roughness=0.86)
    tank = make_mat("tl_tank", "#3878a8", roughness=0.5)

    # Recessed street-level colonnade (騎樓) with corner piers + glowing shopfront
    add_box(0, 2.1, -0.4, 8.6, 4.2, 8.6, shop)
    for px in (-4.6, -1.6, 1.6, 4.6):
        for pz in (-4.6, 4.6):
            add_box(px, 2.1, pz, 0.55, 4.2, 0.55, ochre)
    add_box(0, 11.2, 0, 9.6, 14.0, 9.6, ochre, bevel=0.08)
    for fy in (5.2, 8.6, 12.0, 15.4):
        add_box(0, fy, 0, 10.1, 0.35, 10.1, balc)
        add_window_grid(0, 4.82, 8.2, fy + 0.3, fy + 2.4, 4, 1, shop, normal_dir=(0, 1))
        add_window_grid(0, -4.82, 8.2, fy + 0.3, fy + 2.4, 4, 1, shop, normal_dir=(0, -1))
        add_window_grid(4.82, 0, 8.2, fy + 0.3, fy + 2.4, 4, 1, shop, normal_dir=(1, 0))
        add_window_grid(-4.82, 0, 8.2, fy + 0.3, fy + 2.4, 4, 1, shop, normal_dir=(-1, 0))
    add_box(0, 18.4, 0, 9.8, 0.45, 9.8, roof)
    add_box(-1.5, 19.6, 1.0, 4.2, 2.1, 3.8, roof)
    add_cyl(2.4, 19.6, -1.8, 0.85, 0.85, 1.9, 8, tank)
    export_asset("buildings/hk-tonglau.glb")

    # 2) Kowloon Ceramic-Mosaic Podium Mansion A (紙皮石洋樓, ~26m tall)
    reset_scene()
    rose = make_mat("ca_rose", "#cbb0a4", roughness=0.72)
    pod = make_mat("ca_pod", "#363c4a", roughness=0.58)
    win = make_mat("ca_win", "#24384e", roughness=0.22, metallic=0.5, emissive_hex="#ffd98c", emissive_strength=0.28)
    awn = make_mat("ca_awn", "#a82834", roughness=0.6)
    roof2 = make_mat("ca_roof", "#808690", roughness=0.85)

    add_box(0, 2.3, 0, 10.0, 4.6, 10.0, pod, bevel=0.06)
    add_box(0, 4.5, 0, 10.5, 0.32, 10.5, awn)
    add_window_grid(0, 5.02, 8.6, 0.6, 4.0, 3, 1, win, normal_dir=(0, 1))
    add_window_grid(5.02, 0, 8.6, 0.6, 4.0, 3, 1, win, normal_dir=(1, 0))
    add_window_grid(-5.02, 0, 8.6, 0.6, 4.0, 3, 1, win, normal_dir=(-1, 0))
    # Setback H-plan tower with recessed HK lightwells + concrete sun-breakers!
    add_box(-2.4, 15.3, 0, 4.4, 21.4, 9.2, rose, bevel=0.06)
    add_box(2.4, 15.3, 0, 4.4, 21.4, 9.2, rose, bevel=0.06)
    add_box(0, 15.3, 0, 3.2, 21.4, 5.6, rose)
    for fy in range(7, 26, 3):
        add_box(0, fy, 0, 9.5, 0.22, 9.5, roof2)
    add_window_grid(0, 4.62, 8.2, 5.5, 25.0, 4, 6, win, normal_dir=(0, 1))
    add_window_grid(0, -4.62, 8.2, 5.5, 25.0, 4, 6, win, normal_dir=(0, -1))
    add_window_grid(4.62, 0, 8.2, 5.5, 25.0, 4, 6, win, normal_dir=(1, 0))
    add_window_grid(-4.62, 0, 8.2, 5.5, 25.0, 4, 6, win, normal_dir=(-1, 0))
    add_box(0, 26.8, 0, 4.6, 1.8, 4.6, roof2)
    export_asset("buildings/hk-composite-a.glb")

    # 3) Seafoam Bay-Window Residential Tower B (海翠紙皮石住宅, ~32m tall)
    reset_scene()
    jade = make_mat("cb_jade", "#9cb8b0", roughness=0.70)
    cream_pod = make_mat("cb_pod", "#d8cfc0", roughness=0.65)
    glow = make_mat("cb_glow", "#ffe6a8", roughness=0.22, emissive_hex="#ffd27a", emissive_strength=0.45)
    blue_awn = make_mat("cb_awn", "#1f5484", roughness=0.55)

    add_box(0, 2.4, 0, 10.0, 4.8, 10.0, cream_pod, bevel=0.08)
    add_box(0, 4.7, 0, 10.4, 0.32, 10.4, blue_awn)
    add_box(0, 18.4, 0, 8.8, 27.2, 8.8, jade, bevel=0.10)
    # Projecting HK Bay-Window Stacks (窗台) on all 4 elevations!
    for s in (-1, 1):
        add_box(s * 2.2, 18.4, 4.55, 1.8, 25.6, 0.45, cream_pod)
        add_box(s * 2.2, 18.4, -4.55, 1.8, 25.6, 0.45, cream_pod)
        add_box(4.55, 18.4, s * 2.2, 0.45, 25.6, 1.8, cream_pod)
        add_box(-4.55, 18.4, s * 2.2, 0.45, 25.6, 1.8, cream_pod)
    add_window_grid(0, 4.78, 7.2, 6.0, 30.5, 4, 7, glow, normal_dir=(0, 1))
    add_window_grid(4.78, 0, 7.2, 6.0, 30.5, 4, 7, glow, normal_dir=(1, 0))
    add_window_grid(-4.78, 0, 7.2, 6.0, 30.5, 4, 7, glow, normal_dir=(-1, 0))
    add_box(0, 32.8, 0, 5.2, 1.6, 5.2, cream_pod)
    export_asset("buildings/hk-composite-b.glb")

    # 4) Ginza-Style Commercial Curtain-Wall Tower (銀座式商業大廈, ~36m tall)
    reset_scene()
    curtain = make_mat("gz_glass", "#1e3f60", roughness=0.12, metallic=0.80, emissive_hex="#5cb4f0", emissive_strength=0.32)
    mullion = make_mat("gz_silver", "#d4dde8", roughness=0.26, metallic=0.76)
    neon = make_mat("gz_neon", "#ff84b8", roughness=0.22, emissive_hex="#ff70ab", emissive_strength=0.8)

    add_box(0, 3.0, 0, 10.0, 6.0, 10.0, mullion, bevel=0.10)
    add_box(0, 21.0, 0, 9.0, 30.0, 9.0, curtain, bevel=0.14)
    for fx in (-3.2, 0, 3.2):
        add_box(fx, 21.0, 4.55, 0.22, 29.8, 0.24, mullion)
        add_box(fx, 21.0, -4.55, 0.22, 29.8, 0.24, mullion)
        add_box(4.55, 21.0, fx, 0.24, 29.8, 0.22, mullion)
        add_box(-4.55, 21.0, fx, 0.24, 29.8, 0.22, mullion)
    for ry in (12.0, 22.0, 31.0):
        add_box(0, ry, 0, 9.3, 0.42, 9.3, neon if ry == 22.0 else mullion)
    add_box(0, 36.8, 0, 6.8, 1.6, 6.8, mullion)
    export_asset("buildings/hk-ginza-tower.glb")


if __name__ == "__main__":
    print("=== Building Vehicles, Extra Landmarks & Modular HK Buildings in Blender 4.2 ===")
    build_hk_taxi()
    build_private_car("white", "#f2f4f8")
    build_private_car("blue", "#28589c")
    build_hk_minibus("red", "#c42b32")
    build_hk_minibus("green", "#1f8c4e")
    build_kmb_bus()
    build_ding_ding_tram()

    build_chungking_mansions()
    build_isquare()
    build_harbour_city()
    build_fruit_market()
    build_hkmoa()
    build_m_plus()
    build_science_museum()
    build_jardine_house()
    build_court_final_appeal()
    build_hkcec()

    build_modular_hk_buildings()
    print("=== All 21 New Blender 4.2 GLBs Exported! ===")
