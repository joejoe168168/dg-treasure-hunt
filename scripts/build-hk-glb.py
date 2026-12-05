"""
Procedural architectural GLB asset generator for DG Treasure Hunt.
Builds multi-material, merged-mesh glTF 2.0 binary (.glb) hero landmarks
following ASSET_PIPELINE.md conventions (metres, Y-up, origin at pavement):
  1. public/assets/landmarks/dgjs/dgjs-medium.glb       (DGJS Campus, 1 Jordan Road)
  2. public/assets/landmarks/boc-tower/boc-tower-medium.glb (Bank of China Tower, Central)
  3. public/assets/landmarks/two-ifc/two-ifc-medium.glb     (Two IFC, Central)
"""
import json
import math
import os
import struct


class MeshBucket:
    def __init__(self, name, base_color, metallic=0.1, roughness=0.75, emissive=None):
        self.name = name
        self.base_color = base_color
        self.metallic = metallic
        self.roughness = roughness
        self.emissive = emissive or [0.0, 0.0, 0.0]
        self.positions = []  # flat floats
        self.normals = []    # flat floats
        self.indices = []    # flat uint32

    def add_tri(self, p0, p1, p2, n=None):
        if n is None:
            ux, uy, uz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
            vx, vy, vz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
            nx = uy * vz - uz * vy
            ny = uz * vx - ux * vz
            nz = ux * vy - uy * vx
            ln = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
            n = (nx / ln, ny / ln, nz / ln)
        base = len(self.positions) // 3
        for p in (p0, p1, p2):
            self.positions.extend(p)
            self.normals.extend(n)
        self.indices.extend((base, base + 1, base + 2))

    def add_quad(self, p0, p1, p2, p3, n=None):
        self.add_tri(p0, p1, p2, n)
        self.add_tri(p0, p2, p3, n)

    def add_box(self, cx, cy, cz, w, h, d):
        hx, hy, hz = w * 0.5, h * 0.5, d * 0.5
        x0, x1 = cx - hx, cx + hx
        y0, y1 = cy - hy, cy + hy
        z0, z1 = cz - hz, cz + hz
        # +Z front
        self.add_quad((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), (0, 0, 1))
        # -Z back
        self.add_quad((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0), (0, 0, -1))
        # +X right
        self.add_quad((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (1, 0, 0))
        # -X left
        self.add_quad((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0), (-1, 0, 0))
        # +Y top
        self.add_quad((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0), (0, 1, 0))
        # -Y bottom
        self.add_quad((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (0, -1, 0))

    def add_sloped_quad_box(self, x0, x1, z0, z1, y_bot, y00, y10, y11, y01):
        """Vertical prism from y_bot whose top 4 corners can have independent heights (for BOC bevels!)."""
        b00, b10, b11, b01 = (x0, y_bot, z0), (x1, y_bot, z0), (x1, y_bot, z1), (x0, y_bot, z1)
        t00, t10, t11, t01 = (x0, y00, z0), (x1, y10, z0), (x1, y11, z1), (x0, y01, z1)
        # Front (+Z: b01 -> b11 -> t11 -> t01)
        self.add_quad(b01, b11, t11, t01, (0, 0, 1))
        # Back (-Z: b10 -> b00 -> t00 -> t10)
        self.add_quad(b10, b00, t00, t10, (0, 0, -1))
        # Right (+X: b11 -> b10 -> t10 -> t11)
        self.add_quad(b11, b10, t10, t11, (1, 0, 0))
        # Left (-X: b00 -> b01 -> t01 -> t00)
        self.add_quad(b00, b01, t01, t00, (-1, 0, 0))
        # Sloped top
        self.add_tri(t01, t11, t10)
        self.add_tri(t01, t10, t00)

    def add_cylinder(self, cx, cy, cz, r_top, r_bot, h, segs=12):
        y0, y1 = cy - h * 0.5, cy + h * 0.5
        for i in range(segs):
            a0 = (i / segs) * math.tau
            a1 = ((i + 1) / segs) * math.tau
            c0, s0 = math.cos(a0), math.sin(a0)
            c1, s1 = math.cos(a1), math.sin(a1)
            b0 = (cx + c0 * r_bot, y0, cz + s0 * r_bot)
            b1 = (cx + c1 * r_bot, y0, cz + s1 * r_bot)
            t1 = (cx + c1 * r_top, y1, cz + s1 * r_top)
            t0 = (cx + c0 * r_top, y1, cz + s0 * r_top)
            self.add_quad(b0, b1, t1, t0)
            if r_top > 0.001:
                self.add_tri((cx, y1, cz), t0, t1, (0, 1, 0))

    def add_strut(self, p0, p1, radius=0.22):
        dx, dy, dz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
        ln = math.sqrt(dx * dx + dy * dy + dz * dz)
        if ln < 1e-4:
            return
        ux, uy, uz = dx / ln, dy / ln, dz / ln
        # Orthonormal basis
        ref = (0, 0, 1) if abs(uz) < 0.9 else (1, 0, 0)
        ax = uy * ref[2] - uz * ref[1]
        ay = uz * ref[0] - ux * ref[2]
        az = ux * ref[1] - uy * ref[0]
        al = math.sqrt(ax * ax + ay * ay + az * az) or 1.0
        ax, ay, az = ax / al * radius, ay / al * radius, az / al * radius
        bx = (uy * az - uz * ay)
        by = (uz * ax - ux * az)
        bz = (ux * ay - uy * ax)
        bl = math.sqrt(bx * bx + by * by + bz * bz) or 1.0
        bx, by, bz = bx / bl * radius, by / bl * radius, bz / bl * radius
        segs = 6
        for i in range(segs):
            t0 = (i / segs) * math.tau
            t1 = ((i + 1) / segs) * math.tau
            o0 = (ax * math.cos(t0) + bx * math.sin(t0), ay * math.cos(t0) + by * math.sin(t0), az * math.cos(t0) + bz * math.sin(t0))
            o1 = (ax * math.cos(t1) + bx * math.sin(t1), ay * math.cos(t1) + by * math.sin(t1), az * math.cos(t1) + bz * math.sin(t1))
            q0 = (p0[0] + o0[0], p0[1] + o0[1], p0[2] + o0[2])
            q1 = (p0[0] + o1[0], p0[1] + o1[1], p0[2] + o1[2])
            q2 = (p1[0] + o1[0], p1[1] + o1[1], p1[2] + o1[2])
            q3 = (p1[0] + o0[0], p1[1] + o0[1], p1[2] + o0[2])
            self.add_quad(q0, q1, q2, q3)


def export_glb(filepath, buckets):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    active = [b for b in buckets if b.indices]
    bin_bytes = bytearray()
    buffer_views = []
    accessors = []
    materials = []
    primitives = []

    for idx, b in enumerate(active):
        materials.append({
            "name": b.name,
            "pbrMetallicRoughness": {
                "baseColorFactor": b.base_color,
                "metallicFactor": b.metallic,
                "roughnessFactor": b.roughness,
            },
            "emissiveFactor": b.emissive,
        })

        pos_bytes = struct.pack(f"<{len(b.positions)}f", *b.positions)
        nrm_bytes = struct.pack(f"<{len(b.normals)}f", *b.normals)
        idx_bytes = struct.pack(f"<{len(b.indices)}I", *b.indices)

        xs = b.positions[0::3]
        ys = b.positions[1::3]
        zs = b.positions[2::3]
        p_min = [min(xs), min(ys), min(zs)]
        p_max = [max(xs), max(ys), max(zs)]

        def append_view(data, target):
            while len(bin_bytes) % 4:
                bin_bytes.append(0)
            offset = len(bin_bytes)
            bin_bytes.extend(data)
            bv_index = len(buffer_views)
            buffer_views.append({
                "buffer": 0,
                "byteOffset": offset,
                "byteLength": len(data),
                "target": target,
            })
            return bv_index

        bv_pos = append_view(pos_bytes, 34962)
        bv_nrm = append_view(nrm_bytes, 34962)
        bv_idx = append_view(idx_bytes, 34963)

        acc_pos = len(accessors)
        accessors.append({
            "bufferView": bv_pos,
            "componentType": 5126,
            "count": len(xs),
            "type": "VEC3",
            "min": p_min,
            "max": p_max,
        })
        acc_nrm = len(accessors)
        accessors.append({
            "bufferView": bv_nrm,
            "componentType": 5126,
            "count": len(xs),
            "type": "VEC3",
        })
        acc_idx = len(accessors)
        accessors.append({
            "bufferView": bv_idx,
            "componentType": 5125,
            "count": len(b.indices),
            "type": "SCALAR",
        })

        primitives.append({
            "attributes": {"POSITION": acc_pos, "NORMAL": acc_nrm},
            "indices": acc_idx,
            "material": idx,
        })

    while len(bin_bytes) % 4:
        bin_bytes.append(0)

    gltf = {
        "asset": {"version": "2.0", "generator": "dg-treasure-hunt-hk-glb-builder"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": "LandmarkRoot", "mesh": 0}],
        "meshes": [{"name": "LandmarkMesh", "primitives": primitives}],
        "materials": materials,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_bytes)}],
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)
    with open(filepath, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total_len))
        f.write(struct.pack("<I4s", len(json_bytes), b"JSON"))
        f.write(json_bytes)
        f.write(struct.pack("<I4s", len(bin_bytes), b"BIN\x00"))
        f.write(bin_bytes)
    print(f"Wrote {filepath} ({total_len} bytes, {sum(len(b.indices)//3 for b in active)} tris, {len(active)} draw calls)")


def build_dgjs_campus(out_path):
    """DGJS / DGS Campus at 1 Jordan Road (+Z faces south toward Jordan Road)."""
    white = MeshBucket("DGJSWhiteStone", [0.95, 0.94, 0.91, 1.0], metallic=0.05, roughness=0.72)
    royal = MeshBucket("DGJSRoyalBlue", [0.17, 0.25, 0.55, 1.0], metallic=0.22, roughness=0.45)
    brick = MeshBucket("DGJSHeritageBrick", [0.68, 0.34, 0.26, 1.0], metallic=0.04, roughness=0.85)
    glass = MeshBucket("DGJSCurtainGlass", [0.18, 0.36, 0.52, 1.0], metallic=0.65, roughness=0.18, emissive=[0.08, 0.16, 0.24])
    gold_green = MeshBucket("DGJSCourtAndGold", [0.22, 0.56, 0.36, 1.0], metallic=0.15, roughness=0.8)
    gold = MeshBucket("DGJSCrestGold", [0.95, 0.78, 0.32, 1.0], metallic=0.75, roughness=0.28, emissive=[0.18, 0.13, 0.03])

    # Stepped granite podium terrace
    white.add_box(0, 0.35, 0, 32, 0.7, 17)
    # Junior School Academic Wing (West, 5 storeys)
    white.add_box(-8.5, 7.2, -1.2, 13.5, 13.0, 10.5)
    glass.add_box(-8.5, 7.4, 4.12, 12.2, 10.6, 0.18)
    # Horizontal floor slabs + vertical royal-blue sun fins (signature 2011 DGS/DGJS architecture!)
    for fy in [3.2, 5.8, 8.4, 11.0, 13.6]:
        white.add_box(-8.5, fy, 4.28, 13.8, 0.32, 0.65)
    for fx in [-14.0, -11.8, -9.6, -7.4, -5.2, -3.0]:
        royal.add_box(fx, 7.5, 4.35, 0.24, 10.8, 0.55)

    # Performing Arts / Auditorium Heritage Brick Block (East)
    brick.add_box(8.8, 6.4, -0.8, 12.5, 11.4, 11.2)
    white.add_box(8.8, 12.3, -0.8, 13.1, 0.55, 11.8)
    for fx in [4.2, 6.5, 8.8, 11.1, 13.4]:
        glass.add_box(fx, 6.8, 4.86, 1.35, 7.6, 0.16)
        white.add_box(fx, 6.8, 4.92, 1.55, 0.24, 0.22)

    # Central Entrance Rotunda & Royal-Blue Colonnade facing Jordan Road (+Z)
    glass.add_cylinder(0.2, 6.5, 1.8, 4.2, 4.2, 11.6, segs=16)
    white.add_cylinder(0.2, 12.5, 1.8, 4.6, 4.5, 0.65, segs=16)
    royal.add_box(0.2, 4.2, 6.2, 9.6, 0.55, 3.2)
    for cx in [-3.8, -1.3, 1.7, 4.2]:
        white.add_cylinder(cx, 2.2, 7.3, 0.28, 0.32, 3.8, segs=10)
    # Golden DGJS Crest Medallion above entrance
    gold.add_cylinder(0.2, 9.4, 6.05, 1.05, 1.05, 0.25, segs=16)
    royal.add_cylinder(0.2, 9.4, 6.18, 0.78, 0.78, 0.12, segs=16)

    # Campus Bell / Clock Tower on inner courtyard
    white.add_box(0.2, 15.2, -2.5, 3.4, 6.4, 3.4)
    royal.add_box(0.2, 18.6, -2.5, 3.8, 0.55, 3.8)
    gold.add_cylinder(0.2, 19.8, -2.5, 0.08, 0.18, 2.2, segs=8)

    # Green Sports Court / Astro-pitch apron on west side
    gold_green.add_box(-8.5, 13.82, -1.2, 11.6, 0.16, 8.6)
    # Perimeter campus low wall + blue iron railings along Jordan Road
    for sx in [-12.0, 11.5]:
        white.add_box(sx, 0.9, 8.0, 6.4, 1.2, 0.45)
        royal.add_box(sx, 1.85, 8.0, 6.2, 0.65, 0.14)

    export_glb(out_path, [white, royal, brick, glass, gold_green, gold])


def build_boc_tower(out_path):
    """I.M. Pei's Bank of China Tower — 4 stepped triangular prism quadrants + white X-bracing."""
    glass = MeshBucket("BOCCrystalGlass", [0.16, 0.34, 0.52, 1.0], metallic=0.82, roughness=0.12, emissive=[0.07, 0.16, 0.26])
    frame = MeshBucket("BOCAluminumTruss", [0.88, 0.91, 0.95, 1.0], metallic=0.55, roughness=0.32, emissive=[0.12, 0.15, 0.20])
    granite = MeshBucket("BOCGraniteBase", [0.72, 0.70, 0.67, 1.0], metallic=0.1, roughness=0.78)

    granite.add_box(0, 3.2, 0, 20.5, 6.4, 20.5)
    s = 8.8  # half-width of the 4-quadrant footprint (total 17.6m wide, 92m tall!)
    # Quadrant 1 (-x, +z): steps off at h=40m sloping toward center
    glass.add_sloped_quad_box(-s, 0, 0, s, 6.0, 44.0, 44.0, 35.0, 35.0)
    # Quadrant 2 (+x, +z): steps off at h=58m
    glass.add_sloped_quad_box(0, s, 0, s, 6.0, 62.0, 52.0, 52.0, 62.0)
    # Quadrant 3 (-x, -z): steps off at h=74m
    glass.add_sloped_quad_box(-s, 0, -s, 0, 6.0, 68.0, 78.0, 78.0, 68.0)
    # Quadrant 4 (+x, -z): rises all the way to the 94m prism peak!
    glass.add_sloped_quad_box(0, s, -s, 0, 6.0, 96.0, 84.0, 84.0, 84.0)

    # Signature white/silver megastructure X-braces on all 4 exterior faces
    levels = [6.0, 24.0, 42.0, 60.0, 78.0]
    for i in range(len(levels) - 1):
        y0, y1 = levels[i], levels[i + 1]
        if y1 <= 44.0:
            # Full width X-bracing on lower tiers
            for zf in (-s - 0.08, s + 0.08):
                frame.add_strut((-s, y0, zf), (s, y1, zf), 0.22)
                frame.add_strut((s, y0, zf), (-s, y1, zf), 0.22)
                frame.add_box(0, y1, zf, s * 2, 0.34, 0.28)
            for xf in (-s - 0.08, s + 0.08):
                frame.add_strut((xf, y0, -s), (xf, y1, s), 0.22)
                frame.add_strut((xf, y0, s), (xf, y1, -s), 0.22)
                frame.add_box(xf, y1, 0, 0.28, 0.34, s * 2)
        else:
            # Upper NE quadrant X-bracing
            frame.add_strut((0, y0, -s - 0.08), (s, y1, -s - 0.08), 0.2)
            frame.add_strut((s, y0, -s - 0.08), (0, y1, -s - 0.08), 0.2)
            frame.add_strut((s + 0.08, y0, -s), (s + 0.08, y1, 0), 0.2)
            frame.add_strut((s + 0.08, y0, 0), (s + 0.08, y1, -s), 0.2)

    # Vertical corner columns & twin iconic masts (reaching 112m!)
    for cx, cz, ch in [(-s, s, 36), (s, s, 53), (-s, -s, 69), (s, -s, 85), (0, 0, 96)]:
        frame.add_box(cx, ch * 0.5 + 3, cz, 0.48, ch, 0.48)
    frame.add_cylinder(0.8, 104.0, -0.8, 0.10, 0.26, 18.0, segs=8)
    frame.add_cylinder(3.2, 100.0, -3.2, 0.08, 0.22, 14.0, segs=8)

    export_glb(out_path, [granite, glass, frame])


def build_two_ifc(out_path):
    """Cesar Pelli's Two IFC — tapered silver-blue obelisk + notched corners + sculpted comb crown."""
    glass = MeshBucket("IFCGlass", [0.22, 0.42, 0.62, 1.0], metallic=0.78, roughness=0.14, emissive=[0.08, 0.16, 0.28])
    silver = MeshBucket("IFCSilverCladding", [0.85, 0.89, 0.94, 1.0], metallic=0.62, roughness=0.28, emissive=[0.12, 0.16, 0.22])
    crown_glow = MeshBucket("IFCCrownGlow", [0.95, 0.92, 0.78, 1.0], metallic=0.3, roughness=0.2, emissive=[0.45, 0.42, 0.28])

    # Podium mall (IFC Mall)
    silver.add_box(0, 3.8, 0, 24.0, 7.6, 22.0)
    glass.add_box(0, 4.0, 11.1, 20.0, 5.2, 0.2)

    # 6 tapered shaft tiers rising to 102m
    tiers = [
        (7.5, 24.0, 15.6),
        (24.0, 42.0, 14.8),
        (42.0, 60.0, 13.9),
        (60.0, 76.0, 13.0),
        (76.0, 90.0, 12.0),
        (90.0, 100.0, 10.8),
    ]
    for y0, y1, w in tiers:
        yc, h = (y0 + y1) * 0.5, y1 - y0
        # Cruciform / notched-corner plan: two overlapping boxes!
        glass.add_box(0, yc, 0, w, h, w * 0.82)
        glass.add_box(0, yc, 0, w * 0.82, h, w)
        # Refuge floor metallic band + corner mullions
        silver.add_box(0, y1, 0, w + 0.25, 0.48, w * 0.84)
        silver.add_box(0, y1, 0, w * 0.84, 0.48, w + 0.25)

    # Signature Cesar Pelli "comb / claw" crown fins at the summit
    crown_glow.add_box(0, 102.5, 0, 8.8, 5.0, 8.8)
    for offset in [-3.4, -1.7, 0.0, 1.7, 3.4]:
        fin_h = 8.2 if abs(offset) < 2.0 else 6.4
        silver.add_box(offset, 102.0 + fin_h * 0.5, 4.6, 0.48, fin_h, 0.65)
        silver.add_box(offset, 102.0 + fin_h * 0.5, -4.6, 0.48, fin_h, 0.65)
        silver.add_box(4.6, 102.0 + fin_h * 0.5, offset, 0.65, fin_h, 0.48)
        silver.add_box(-4.6, 102.0 + fin_h * 0.5, offset, 0.65, fin_h, 0.48)

    export_glb(out_path, [silver, glass, crown_glow])


if __name__ == "__main__":
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "assets", "landmarks"))
    build_dgjs_campus(os.path.join(root, "dgjs", "dgjs-medium.glb"))
    build_boc_tower(os.path.join(root, "boc-tower", "boc-tower-medium.glb"))
    build_two_ifc(os.path.join(root, "two-ifc", "two-ifc-medium.glb"))
