"""
Blender 4.2 LTS Builder — Part 3 (V2.4 Realism Expansion):
  • 12 New Authentic Hong Kong District Landmarks (.glb):
      kcc (Kowloon Cricket Club Pavilion & Oval)
      australia-dairy (Parkes St Cha Chaan Teng Shophouse)
      jade-market (Kansu St Emerald Bazaar)
      cinematheque (Broadway Cinematheque & Prosperous Garden)
      park-lane (Nathan Rd Park Lane Colonnade Pavilions)
      rosewood-vd (Rosewood / Victoria Dockside Supertall)
      china-hk-city (China Hong Kong City Twin Gold Towers)
      ocean-terminal-ship (Ocean Terminal & Luxury Cruise Ship)
      icc (484m International Commerce Centre Supertall)
      exchange-sq (Central Exchange Square Curved Towers)
      temple-paifang (Temple St Multi-Tier Chinese Archway)
      dgjs-handbell-pavilion (DGJS Royal-Blue Handbell Music Gazebo)
  • 6 New Modular 3D Hong Kong Street-Block Building Archetypes (.glb, 10m x 10m base):
      hk-corner-curved (1950s Rounded-Corner Cantonese Composite Mansion)
      hk-pencil-tower (Slim HK Single-Lot Boutique Residential Tower)
      hk-bamboo-reno (HK Apartment Block Wrapped in Bamboo Scaffolding & Green Mesh)
      hk-neon-commercial (Nathan Rd Multi-Signboard Commercial Podium Building)
      hk-modern-office (Grade-A Sapphire Diagrid Curtain-Wall Office Tower)
      hk-heritage-shophouse (Pre-War Verandah Colonnade Shophouse Row)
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
extra = import_module("blender-build-extra")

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
export_asset = extra.export_asset


# ==============================================================================
# PART A: 12 NEW REALISTIC HONG KONG LANDMARKS (.GLB)
# ==============================================================================
def build_kcc():
    reset_scene()
    turf = make_mat("kcc_turf", "#348a48", roughness=0.88)
    wall = make_mat("kcc_wall", "#f5efe2", roughness=0.62)
    brick = make_mat("kcc_brick", "#8a3c30", roughness=0.72)
    pitch_m = make_mat("kcc_pitch", "#decb9e", roughness=0.82)
    gold = make_mat("kcc_gold", "#f2ca52", roughness=0.32, metallic=0.65)

    # Low stone boundary kerb + lush cricket oval + sand-clay pitch + white wickets
    add_cyl(0, 0.14, 0, 12.2, 12.5, 0.28, 28, wall, smooth=True)
    add_cyl(0, 0.24, 0, 11.4, 11.4, 0.18, 28, turf, smooth=True)
    add_box(0, 0.35, 0, 2.4, 0.05, 7.2, pitch_m)
    for sz in (-3.1, 3.1):
        add_box(0, 0.62, sz, 0.45, 0.55, 0.06, wall)
    # Colonial Clubhouse Pavilion on back (-Z) edge facing +Z toward Jordan Rd & DGJS!
    add_box(0, 2.3, -8.2, 9.6, 4.6, 4.6, wall, bevel=0.08)
    add_arch_facade(0, 0.2, -5.85, 8.6, 2.8, 0.36, 5, wall, facing_z=True)
    pts_b = [(-5.1, -10.8), (5.1, -10.8), (5.1, -5.6), (-5.1, -5.6)]
    pts_t = [(-3.2, -8.3), (3.2, -8.3), (3.2, -8.1), (-3.2, -8.1)]
    add_prism_points(pts_b, pts_t, 4.6, 6.4, brick)
    add_cyl(0, 5.5, -5.82, 0.55, 0.55, 0.16, 14, gold, rot_x=math.pi / 2)
    export_asset("landmarks/kcc/kcc.glb")


def build_australia_dairy():
    reset_scene()
    ochre = make_mat("ad_wall", "#d8cab0", roughness=0.76)
    tile_green = make_mat("ad_green", "#366854", roughness=0.58)
    sign_yel = make_mat("ad_yel", "#ffe054", roughness=0.25, emissive_hex="#ffd23c", emissive_strength=0.65)
    shop_glow = make_mat("ad_shop", "#fff3cc", roughness=0.2, emissive_hex="#ffe29a", emissive_strength=0.75)
    steel = make_mat("ad_steel", "#cfd6df", roughness=0.3, metallic=0.7)

    # Classic 6-Storey Parkes St Chamfered-Corner Tong Lau + Cha Chaan Teng Ground Shop!
    add_box(0, 2.2, 0, 10.8, 4.4, 10.8, steel, bevel=0.12)
    add_box(0, 1.8, -5.42, 8.8, 2.9, 0.18, shop_glow)
    add_box(5.42, 1.8, 0, 0.18, 2.9, 8.8, shop_glow)
    # Iconic bright yellow Cha Chaan Teng fascia awning
    add_box(0, 3.85, -5.75, 10.6, 0.85, 1.1, sign_yel, bevel=0.05)
    add_box(5.75, 3.85, 0, 1.1, 0.85, 10.6, sign_yel, bevel=0.05)
    # Upper 5 storeys with recessed Cantonese balconies & green ceramic spandrels
    add_box(0, 12.6, 0, 10.4, 16.4, 10.4, ochre, bevel=0.14)
    for fy in (6.2, 9.4, 12.6, 15.8, 19.0):
        add_box(0, fy, 0, 10.85, 0.42, 10.85, tile_green)
        add_window_grid(0, -5.24, 8.6, fy + 0.4, fy + 2.3, 4, 1, shop_glow, normal_dir=(0, -1))
        add_window_grid(5.24, 0, 8.6, fy + 0.4, fy + 2.3, 4, 1, shop_glow, normal_dir=(1, 0))
    add_box(-2.0, 21.6, 1.5, 4.4, 1.8, 4.0, ochre)
    export_asset("landmarks/australia-dairy/australia-dairy.glb")


def build_jade_market():
    reset_scene()
    jade = make_mat("jm_roof", "#167a56", roughness=0.38, metallic=0.22)
    cream = make_mat("jm_wall", "#f2ead9", roughness=0.72)
    red = make_mat("jm_red", "#b8292f", roughness=0.52)
    gold = make_mat("jm_gold", "#f0c248", roughness=0.32, metallic=0.65, emissive_hex="#ffd25a", emissive_strength=0.35)

    add_box(0, 2.0, 0, 12.8, 4.0, 8.8, cream, bevel=0.06)
    for x in (-5.6, -1.9, 1.9, 5.6):
        add_cyl(x, 2.0, 4.55, 0.22, 0.24, 4.0, 10, red)
        add_cyl(x, 2.0, -4.55, 0.22, 0.24, 4.0, 10, red)
    # Twin pitched glazed emerald-jade bazaar roofs + golden ridge finials
    for cx in (-3.2, 3.2):
        pts_b = [(cx - 3.5, -4.9), (cx + 3.5, -4.9), (cx + 3.5, 4.9), (cx - 3.5, 4.9)]
        pts_t = [(cx - 0.3, -3.6), (cx + 0.3, -3.6), (cx + 0.3, 3.6), (cx - 0.3, 3.6)]
        add_prism_points(pts_b, pts_t, 4.0, 6.2, jade)
        add_dome(cx, 6.35, 0, 0.36, 0.45, 0.36, 10, 6, gold)
    export_asset("landmarks/jade-market/jade-market.glb")


def build_cinematheque():
    reset_scene()
    cobalt = make_mat("bc_blue", "#1d4ca6", roughness=0.38, metallic=0.25)
    yellow = make_mat("bc_yel", "#f4c434", roughness=0.36)
    cafe = make_mat("bc_cafe", "#ffe8a8", roughness=0.18, emissive_hex="#ffd478", emissive_strength=0.75)
    tower_m = make_mat("bc_twr", "#d8cfc4", roughness=0.72)

    # Iconic 4-Storey Art-House Cinema Cube + Canary-Yellow Blade Fins + Warm Kubrick Bookshop!
    add_box(0, 6.2, 0, 12.8, 12.4, 10.8, cobalt, bevel=0.10)
    add_box(3.8, 6.9, 0, 2.6, 13.8, 11.4, yellow, bevel=0.06)
    for z in (-3.6, -1.2, 1.2, 3.6):
        add_box(6.52, 7.2, z, 0.35, 9.2, 0.32, yellow)
    add_box(2.2, 2.0, 5.45, 7.6, 3.4, 0.22, cafe)
    add_box(6.45, 2.0, 1.8, 0.22, 3.4, 6.4, cafe)
    # Prosperous Garden residential slab rising behind (-X)
    add_box(-3.6, 16.5, -1.2, 5.2, 21.0, 9.4, tower_m, bevel=0.08)
    add_window_grid(0 - 0.95, -1.2, 7.8, 13.0, 25.5, 4, 4, cafe, normal_dir=(1, 0))
    export_asset("landmarks/cinematheque/cinematheque.glb")


def build_park_lane():
    reset_scene()
    stone = make_mat("pl_stone", "#f4f0e6", roughness=0.54)
    navy = make_mat("pl_navy", "#1f3868", roughness=0.40, metallic=0.25)
    win = make_mat("pl_win", "#fff1c6", roughness=0.18, emissive_hex="#ffd47e", emissive_strength=0.72)
    leaf = make_mat("pl_leaf", "#2c7d42", roughness=0.84)
    trunk = make_mat("pl_trunk", "#5c422a", roughness=0.88)

    # 3 Neoclassical White Colonnade Pavilions + Mature Rooftop Banyan Boulevard!
    for i in range(3):
        pz = -16.8 + (i - 1) * 9.2
        add_box(0, 2.65, pz, 3.4, 5.3, 7.6, stone, bevel=0.06)
        add_box(0, 5.42, pz, 3.85, 0.40, 8.05, navy)
        add_box(1.73, 1.75, pz, 0.16, 2.7, 6.2, win)
        for cz in (-3.2, -1.1, 1.1, 3.2):
            add_cyl(1.82, 2.6, pz + cz, 0.14, 0.16, 5.1, 8, stone)
        add_cyl(-0.8, 6.8, pz, 0.32, 0.44, 3.0, 7, trunk)
        add_dome(-0.3, 8.7, pz, 2.9, 2.1, 3.3, 12, 6, leaf)
    export_asset("landmarks/park-lane/park-lane.glb")


def build_rosewood_vd():
    reset_scene()
    glass = make_mat("rv_glass", "#173650", roughness=0.12, metallic=0.82, emissive_hex="#58ace0", emissive_strength=0.34)
    stone = make_mat("rv_stone", "#dfd4be", roughness=0.58)
    lantern = make_mat("rv_glow", "#ffe8b4", roughness=0.18, emissive_hex="#ffd685", emissive_strength=0.85)

    # KPF 284m Stepped Harbourfront Supertall (Rosewood / Victoria Dockside)
    tiers = [(0, 22.0, 11.6, 44.0), (0, 58.0, 9.8, 28.0), (0, 79.0, 8.0, 14.0)]
    for _, cy, w, h in tiers:
        add_box(0, cy, 0, w, h, w, glass, bevel=0.14)
        for k in (-0.36, -0.12, 0.12, 0.36):
            add_box(k * w, cy, w * 0.51, 0.28, h - 0.6, 0.28, stone)
            add_box(k * w, cy, -w * 0.51, 0.28, h - 0.6, 0.28, stone)
            add_box(w * 0.51, cy, k * w, 0.28, h - 0.6, 0.28, stone)
            add_box(-w * 0.51, cy, k * w, 0.28, h - 0.6, 0.28, stone)
    for ty, tw in ((44.2, 12.1), (72.2, 10.3), (86.2, 8.6)):
        add_box(0, ty, 0, tw, 0.85, tw, stone)
    add_box(0, 88.6, 0, 6.4, 4.0, 6.4, lantern, bevel=0.10)
    export_asset("landmarks/rosewood-vd/rosewood-vd.glb")


def build_china_hk_city():
    reset_scene()
    gold_glass = make_mat("chkc_gold", "#d6a438", roughness=0.12, metallic=0.88, emissive_hex="#ffd268", emissive_strength=0.25)
    granite = make_mat("chkc_base", "#c8bfb2", roughness=0.65)
    win = make_mat("chkc_win", "#ffe8a4", roughness=0.2, emissive_hex="#ffd26e", emissive_strength=0.6)

    # Iconic Canton Road Golden Reflective Twin Portal Towers + Skybridge!
    add_box(0, 3.2, 0, 15.8, 6.4, 23.6, granite, bevel=0.10)
    add_box(8.0, 2.2, 0, 0.24, 3.4, 18.0, win)
    for tz in (-7.2, 7.2):
        add_box(0, 15.8, tz, 14.6, 19.2, 7.8, gold_glass, bevel=0.14)
    # Signature High-Level Golden Portal Skybridge linking the towers!
    add_box(0, 22.8, 0, 13.8, 4.8, 6.8, gold_glass, bevel=0.10)
    export_asset("landmarks/china-hk-city/china-hk-city.glb")


def build_ocean_terminal_ship():
    reset_scene()
    white = make_mat("ot_white", "#f4f6f9", roughness=0.40, metallic=0.18)
    hull_blue = make_mat("ot_blue", "#184680", roughness=0.35, metallic=0.3)
    funnel_red = make_mat("ot_red", "#cf2e36", roughness=0.36)
    glass = make_mat("ot_glass", "#1d4e72", roughness=0.12, metallic=0.78, emissive_hex="#7ed4ff", emissive_strength=0.45)

    # Ocean Terminal Stepped Rooftop Viewing Decks (centered at x = +10)
    for w, h, d, y, x in ((21, 3.2, 28, 1.6, 10), (17.5, 3.0, 22, 4.7, 8.8), (14, 2.6, 16, 7.5, 7.6)):
        add_box(x, y, -6, w, h, d, white, bevel=0.08)
        add_box(x, y + 0.3, -6, w + 0.2, 1.1, d - 1.5, glass)

    # Sculpted Luxury Cruise Liner berthed alongside (centered at x = -6, z = +7)
    pts_hb = [(-11.2, -16), (-0.8, -16), (-0.8, 22), (-6.0, 31.5), (-11.2, 22)]
    pts_ht = [(-11.8, -17), (-0.2, -17), (-0.2, 23), (-6.0, 33.5), (-11.8, 23)]
    add_prism_points(pts_hb, pts_ht, 0.0, 5.4, white)
    add_box(-6.0, 1.6, 4.0, 11.7, 0.65, 39.0, hull_blue)
    for tier in range(3):
        add_box(-6.0, 6.8 + tier * 2.4, 2.0 - tier * 1.5, 9.2 - tier * 0.8, 2.2, 32.0 - tier * 3.5, white, bevel=0.08)
        add_box(-6.0, 7.0 + tier * 2.4, 2.0 - tier * 1.5, 9.4 - tier * 0.8, 0.9, 29.0 - tier * 3.5, glass)
    add_cyl(-6.0, 14.8, -2.0, 1.45, 1.15, 4.4, 14, funnel_red, smooth=True)
    export_asset("landmarks/ocean-terminal-ship/ocean-terminal-ship.glb")


def build_icc():
    reset_scene()
    glass = make_mat("icc_glass", "#224a73", roughness=0.12, metallic=0.82, emissive_hex="#62b4f2", emissive_strength=0.35)
    silver = make_mat("icc_silver", "#d8e2ee", roughness=0.25, metallic=0.78)
    crown = make_mat("icc_crown", "#9fe0ff", roughness=0.15, emissive_hex="#7ed4ff", emissive_strength=0.95)

    # KPF 484m Tapered Re-Entrant Corner Supertall!
    pts_b = [(-11, -9), (-9, -11), (9, -11), (11, -9), (11, 9), (9, 11), (-9, 11), (-11, 9)]
    pts_t = [(-7.5, -6), (-6, -7.5), (6, -7.5), (7.5, -6), (7.5, 6), (6, 7.5), (-6, 7.5), (-7.5, 6)]
    add_prism_points(pts_b, pts_t, 0.0, 106.0, glass)
    for s in (-1, 1):
        add_box(s * 8.6, 53.0, s * 8.6, 1.1, 106.0, 1.1, silver)
        add_box(s * 8.6, 53.0, -s * 8.6, 1.1, 106.0, 1.1, silver)
    add_box(0, 109.5, 0, 12.2, 6.8, 12.2, crown, bevel=0.12)
    export_asset("landmarks/icc/icc.glb")


def build_exchange_sq():
    reset_scene()
    rose = make_mat("ex_rose", "#c8a89e", roughness=0.48, metallic=0.25)
    silver_glass = make_mat("ex_glass", "#2b5270", roughness=0.12, metallic=0.84, emissive_hex="#78c4f0", emissive_strength=0.32)

    # Central's Iconic Bullnose-Curved Twin Rose-Granite & Silver-Glass Towers!
    add_box(0, 3.0, 0, 22.0, 6.0, 14.0, rose, bevel=0.12)
    for sx, h in ((-5.2, 68.0), (5.4, 58.0)):
        add_cyl(sx, h * 0.5, -2.5, 4.8, 4.8, h, 20, silver_glass, smooth=True)
        add_box(sx, h * 0.5, 1.5, 9.6, h, 7.2, rose, bevel=0.10)
        for ry in range(10, int(h), 6):
            add_cyl(sx, ry, -2.5, 4.92, 4.92, 0.9, 20, rose, smooth=True)
    export_asset("landmarks/exchange-sq/exchange-sq.glb")


def build_temple_paifang():
    reset_scene()
    red = make_mat("tp_red", "#c4282e", roughness=0.48)
    gold = make_mat("tp_gold", "#f0be42", roughness=0.30, metallic=0.68, emissive_hex="#ffd25a", emissive_strength=0.3)
    jade = make_mat("tp_jade", "#1b7852", roughness=0.40, metallic=0.22)
    stone = make_mat("tp_stone", "#d8d2c6", roughness=0.75)

    for sx in (-4.5, 4.5):
        add_box(sx, 0.55, 0, 1.15, 1.1, 1.15, stone, bevel=0.06)
        add_cyl(sx, 4.1, 0, 0.38, 0.42, 7.0, 12, red, smooth=True)
    add_box(0, 6.9, 0, 11.4, 1.25, 0.95, red, bevel=0.05)
    add_box(0, 6.9, 0, 6.4, 1.45, 1.08, gold)
    # Multi-tier Cantonese upturned glazed-tile roofs (中心主樓 + 兩側次樓)
    pts_mb = [(-4.2, -1.35), (4.2, -1.35), (4.2, 1.35), (-4.2, 1.35)]
    pts_mt = [(-3.0, -0.35), (3.0, -0.35), (3.0, 0.35), (-3.0, 0.35)]
    add_prism_points(pts_mb, pts_mt, 7.65, 8.95, jade)
    for sx in (-5.1, 5.1):
        pts_sb = [(sx - 1.8, -1.15), (sx + 1.8, -1.15), (sx + 1.8, 1.15), (sx - 1.8, 1.15)]
        pts_st = [(sx - 1.1, -0.3), (sx + 1.1, -0.3), (sx + 1.1, 0.3), (sx - 1.1, 0.3)]
        add_prism_points(pts_sb, pts_st, 6.6, 7.6, jade)
    add_dome(0, 9.15, 0, 0.32, 0.42, 0.32, 10, 6, gold)
    export_asset("landmarks/temple-paifang/temple-paifang.glb")


def build_dgjs_handbell_pavilion():
    reset_scene()
    royal = make_mat("hb_royal", "#1d3178", roughness=0.36, metallic=0.25)
    white = make_mat("hb_white", "#f7f6f2", roughness=0.52)
    gold = make_mat("hb_gold", "#ffcf48", roughness=0.20, metallic=0.85, emissive_hex="#ffc93c", emissive_strength=0.45)
    velvet = make_mat("hb_velvet", "#9e1f38", roughness=0.68)

    # Raised Circular Royal-Blue & White School Music Gazebo Stage + 5 Gleaming Handbells!
    add_cyl(0, 0.16, 0, 2.35, 2.55, 0.32, 20, white, smooth=True)
    add_cyl(0, 0.34, 0, 2.15, 2.20, 0.08, 20, royal, smooth=True)
    for a_i in range(4):
        ang = (a_i + 0.5) * math.pi * 0.5
        add_cyl(math.cos(ang) * 1.85, 1.85, math.sin(ang) * 1.85, 0.11, 0.13, 3.0, 10, white, smooth=True)
    add_cyl(0, 3.45, 0, 2.55, 2.55, 0.28, 20, royal, smooth=True)
    add_dome(0, 3.58, 0, 2.35, 1.15, 2.35, 20, 8, royal, smooth=True)
    add_dome(0, 4.82, 0, 0.24, 0.35, 0.24, 12, 6, gold)

    # Velvet Choir Table + 5 Sculpted Golden Handbells in front!
    add_box(0, 0.82, 0.25, 2.55, 0.88, 0.82, velvet, bevel=0.05)
    for i in range(5):
        bx = -0.92 + i * 0.46
        add_cyl(bx, 1.48, 0.25, 0.06, 0.20, 0.36, 12, gold, smooth=True)
        add_box(bx, 1.74, 0.25, 0.05, 0.18, 0.05, royal)
    export_asset("landmarks/dgjs-handbell-pavilion/dgjs-handbell-pavilion.glb")


# ==============================================================================
# PART B: 6 NEW MODULAR 3D HONG KONG STREET-BLOCK BUILDINGS (10m x 10m base)
# ==============================================================================
def build_extra_modular_hk_buildings():
    # 5) 1950s Rounded-Corner Cantonese Composite Mansion (街角圓弧立信式大廈, ~28m)
    reset_scene()
    cream = make_mat("cc_cream", "#e0d3bc", roughness=0.72)
    maroon = make_mat("cc_maroon", "#8c2632", roughness=0.55)
    shop = make_mat("cc_shop", "#ffe9aa", roughness=0.2, emissive_hex="#ffd272", emissive_strength=0.65)
    win = make_mat("cc_win", "#22384e", roughness=0.22, metallic=0.5, emissive_hex="#ffe094", emissive_strength=0.3)

    add_cyl(0, 2.3, 0, 5.2, 5.2, 4.6, 20, shop, smooth=True)
    add_cyl(0, 4.65, 0, 5.55, 5.55, 0.38, 20, maroon, smooth=True)
    add_box(0, 16.2, 0, 8.2, 23.2, 8.2, cream, bevel=0.95)
    for fy in range(7, 27, 3):
        add_box(0, fy, 0, 9.6, 0.28, 9.6, maroon if fy == 7 else cream, bevel=0.8)
    add_window_grid(0, 4.22, 6.8, 5.8, 26.2, 4, 6, win, normal_dir=(0, 1))
    add_window_grid(0, -4.22, 6.8, 5.8, 26.2, 4, 6, win, normal_dir=(0, -1))
    add_window_grid(4.22, 0, 6.8, 5.8, 26.2, 4, 6, win, normal_dir=(1, 0))
    add_window_grid(-4.22, 0, 6.8, 5.8, 26.2, 4, 6, win, normal_dir=(-1, 0))
    export_asset("buildings/hk-corner-curved.glb")

    # 6) Slim HK Boutique Pencil Residential Tower (單幢式精品住宅大廈, ~38m)
    reset_scene()
    stone = make_mat("pt_stone", "#d6cec2", roughness=0.62)
    slate = make_mat("pt_slate", "#48566a", roughness=0.45, metallic=0.35)
    glow = make_mat("pt_glow", "#ffe6a8", roughness=0.2, emissive_hex="#ffd478", emissive_strength=0.48)

    add_box(0, 2.6, 0, 9.8, 5.2, 9.8, stone, bevel=0.08)
    add_box(0, 21.4, 0, 6.8, 32.4, 6.8, slate, bevel=0.10)
    for s in (-1, 1):
        add_box(s * 3.55, 21.4, 0, 0.55, 30.8, 3.8, stone)
        add_box(0, 21.4, s * 3.55, 3.8, 30.8, 0.55, stone)
    add_window_grid(0, 3.86, 3.2, 6.4, 35.8, 2, 8, glow, normal_dir=(0, 1))
    add_window_grid(0, -3.86, 3.2, 6.4, 35.8, 2, 8, glow, normal_dir=(0, -1))
    add_window_grid(3.86, 0, 3.2, 6.4, 35.8, 2, 8, glow, normal_dir=(1, 0))
    add_window_grid(-3.86, 0, 3.2, 6.4, 35.8, 2, 8, glow, normal_dir=(-1, 0))
    add_box(0, 38.2, 0, 7.6, 1.4, 7.6, stone)
    export_asset("buildings/hk-pencil-tower.glb")

    # 7) HK Building Wrapped in Bamboo Scaffolding & Green Safety Mesh (竹棚維修大廈, ~24m)
    reset_scene()
    conc = make_mat("bm_conc", "#b8b2a6", roughness=0.82)
    net = make_mat("bm_net", "#1e7c4c", roughness=0.68)
    bamboo = make_mat("bm_pole", "#dec072", roughness=0.65)
    shop_b = make_mat("bm_shop", "#ffe59e", roughness=0.22, emissive_hex="#ffc964", emissive_strength=0.6)

    add_box(0, 2.2, 0, 9.6, 4.4, 9.6, shop_b)
    add_box(0, 14.2, 0, 9.0, 19.6, 9.0, conc, bevel=0.06)
    # Upper-half emerald construction safety netting + golden bamboo grid!
    add_box(0, 17.5, 0, 9.75, 13.4, 9.75, net, bevel=0.04)
    for k in (-4.2, -2.1, 0.0, 2.1, 4.2):
        add_box(k, 17.5, 4.94, 0.11, 14.0, 0.11, bamboo)
        add_box(k, 17.5, -4.94, 0.11, 14.0, 0.11, bamboo)
        add_box(4.94, 17.5, k, 0.11, 14.0, 0.11, bamboo)
        add_box(-4.94, 17.5, k, 0.11, 14.0, 0.11, bamboo)
    for hy in (11.5, 15.5, 19.5, 23.5):
        add_box(0, hy, 0, 9.95, 0.11, 9.95, bamboo)
    export_asset("buildings/hk-bamboo-reno.glb")

    # 8) Mong Kok / Nathan Rd Multi-Signboard Commercial Podium Building (霓虹招牌商業大廈, ~29m)
    reset_scene()
    tile = make_mat("nc_tile", "#b4c0cc", roughness=0.68)
    dark_pod = make_mat("nc_pod", "#282e3c", roughness=0.52)
    sign_pink = make_mat("nc_pink", "#ff5c98", roughness=0.22, emissive_hex="#ff4c8b", emissive_strength=0.85)
    sign_gold = make_mat("nc_gold", "#ffd24c", roughness=0.22, emissive_hex="#ffc438", emissive_strength=0.85)
    sign_cyan = make_mat("nc_cyan", "#4ce8ff", roughness=0.22, emissive_hex="#38d8f5", emissive_strength=0.85)

    add_box(0, 3.6, 0, 10.0, 7.2, 10.0, dark_pod, bevel=0.06)
    # Stacked glowing HK commercial billboards around podium & vertical blade signs!
    add_box(0, 2.0, 5.08, 8.8, 2.4, 0.20, sign_gold)
    add_box(-2.2, 5.3, 5.12, 4.2, 1.8, 0.24, sign_pink)
    add_box(2.4, 5.3, 5.12, 4.0, 1.8, 0.24, sign_cyan)
    add_box(5.12, 4.8, 0, 0.24, 3.2, 7.8, sign_gold)
    add_box(-5.12, 4.8, 0, 0.24, 3.2, 7.8, sign_pink)
    add_box(0, 18.0, 0, 8.8, 21.6, 8.8, tile, bevel=0.08)
    add_window_grid(0, 4.44, 7.4, 8.2, 27.6, 4, 5, sign_cyan, normal_dir=(0, 1))
    add_window_grid(4.44, 0, 7.4, 8.2, 27.6, 4, 5, sign_gold, normal_dir=(1, 0))
    add_window_grid(-4.44, 0, 7.4, 8.2, 27.6, 4, 5, sign_gold, normal_dir=(-1, 0))
    export_asset("buildings/hk-neon-commercial.glb")

    # 9) Grade-A Sapphire Diagrid Curtain-Wall Office Tower (甲級寫字樓玻璃幕牆大廈, ~42m)
    reset_scene()
    sapphire = make_mat("mo_glass", "#163858", roughness=0.10, metallic=0.84, emissive_hex="#54ace8", emissive_strength=0.35)
    alu = make_mat("mo_alu", "#dce4ee", roughness=0.24, metallic=0.80)
    green = make_mat("mo_green", "#36884c", roughness=0.82)

    add_box(0, 3.0, 0, 9.8, 6.0, 9.8, alu, bevel=0.10)
    add_box(0, 22.5, 0, 8.8, 33.0, 8.8, sapphire, bevel=0.14)
    # Sky-garden refuge terrace mid-tower + rooftop crown fins!
    add_box(0, 21.0, 0, 9.2, 1.1, 9.2, green)
    for k in (-3.2, -1.1, 1.1, 3.2):
        add_box(k, 23.2, 4.46, 0.20, 34.2, 0.26, alu)
        add_box(k, 23.2, -4.46, 0.20, 34.2, 0.26, alu)
        add_box(4.46, 23.2, k, 0.26, 34.2, 0.20, alu)
        add_box(-4.46, 23.2, k, 0.26, 34.2, 0.20, alu)
    add_box(0, 40.2, 0, 9.1, 2.2, 9.1, alu, bevel=0.08)
    export_asset("buildings/hk-modern-office.glb")

    # 10) Pre-War Cantonese Verandah Shophouse Row (戰前騎樓唐樓群, ~16.5m)
    reset_scene()
    plaster = make_mat("hs_wall", "#e6d8be", roughness=0.76)
    shutter = make_mat("hs_shut", "#2b684e", roughness=0.58)
    brick_r = make_mat("hs_roof", "#8e3a2e", roughness=0.72)
    warm = make_mat("hs_warm", "#ffe8a4", roughness=0.22, emissive_hex="#ffd272", emissive_strength=0.6)

    # Recessed pedestrian colonnade + 4 tall square verandah columns across front!
    add_box(0, 2.2, -0.8, 9.4, 4.4, 8.0, warm)
    for px in (-4.4, -1.5, 1.5, 4.4):
        add_box(px, 2.2, 4.4, 0.65, 4.4, 0.65, plaster)
    add_box(0, 9.8, 0.2, 9.6, 10.8, 9.4, plaster, bevel=0.06)
    for fy in (5.6, 9.2, 12.6):
        add_box(0, fy, 0.2, 10.0, 0.32, 9.8, shutter)
        add_window_grid(0, 4.94, 8.0, fy + 0.35, fy + 2.5, 3, 1, warm, shutter, normal_dir=(0, 1))
        add_window_grid(0, -4.54, 8.0, fy + 0.35, fy + 2.5, 3, 1, warm, shutter, normal_dir=(0, -1))
    pts_b = [(-5.0, -4.7), (5.0, -4.7), (5.0, 5.1), (-5.0, 5.1)]
    pts_t = [(-4.8, -0.1), (4.8, -0.1), (4.8, 0.5), (-4.8, 0.5)]
    add_prism_points(pts_b, pts_t, 15.2, 16.8, brick_r)
    export_asset("buildings/hk-heritage-shophouse.glb")


if __name__ == "__main__":
    print("=== Building 18 New Realistic Hong Kong Landmarks & Street Buildings in Blender 4.2 ===")
    build_kcc()
    build_australia_dairy()
    build_jade_market()
    build_cinematheque()
    build_park_lane()
    build_rosewood_vd()
    build_china_hk_city()
    build_ocean_terminal_ship()
    build_icc()
    build_exchange_sq()
    build_temple_paifang()
    build_dgjs_handbell_pavilion()
    build_extra_modular_hk_buildings()
    print("=== All 18 V2.4 Blender 4.2 GLBs Exported! (57 Total GLB Models!) ===")
