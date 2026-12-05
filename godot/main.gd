extends Node2D
# TP Circuit Trainer: Godot 4 port of the practice circuit.
# World units are metres. x runs right, y runs down, heading 0 faces +x.
# Ported from ../index.html: automatic gearbox, practice circuit, top-down views,
# kerb collision, six courses and the TP demerit rules. Not yet ported:
# Ubi map, driver's seat view, manual gearbox, traffic, sounds, beginner guide.

# ---------- Map: practice circuit ----------
const K := 0.6            # kerb width
const S_W := 4.4          # S-course lane width
const WW := 160.0
const WH := 110.0

const RECTS: Array[Rect2] = [
	Rect2(6, 97, 148, 7), Rect2(6, 6, 148, 7), Rect2(6, 6, 7, 98), Rect2(147, 6, 7, 98), Rect2(13, 50, 134, 7),
	Rect2(24, 75, 4, 22.5), Rect2(24, 75, 20, 4), Rect2(40, 56.5, 4, 22.5),
	Rect2(70, 13, 7.5, 2.6), Rect2(13, 28, 5.5, 2.7), Rect2(118, 12.5, 9.5, 20),
]
const CRANK_RECTS: Array[Rect2] = [Rect2(24, 75, 4, 22.5), Rect2(24, 75, 20, 4), Rect2(40, 56.5, 4, 22.5)]
const PAR_LOT := Rect2(70, 13, 7.5, 2.6)
const VER_LOT := Rect2(13, 28, 5.5, 2.7)
const VER_H := PI
const TURN_RECT := Rect2(118, 12.5, 9.5, 20)
const TURN_MOUTH := 12.5
const SLOPE_RECT := Rect2(147, 64, 7, 28)
const STOP_LINE_Y := 74.0
const CREST_Y := 64.0

const ORDER: Array[String] = ["crank", "s", "slope", "turn", "par", "ver"]
const NAMES := {
	"crank": "Crank course", "s": "S-course", "slope": "Slope",
	"turn": "Directional change", "par": "Parallel parking", "ver": "Vertical parking",
}
const TARGETS := {
	"crank": Vector2(26, 96), "s": Vector2(112, 96), "slope": Vector2(150.5, 92),
	"turn": Vector2(122.7, 14), "par": Vector2(73.7, 14), "ver": Vector2(14, 29.3),
}
# approach points (x, y, heading) used by checkpoint retry
const APPROACH := {
	"crank": Vector3(12, 98.75, 0), "s": Vector3(92, 98.75, 0), "slope": Vector3(148.75, 99, -PI / 2),
	"turn": Vector3(140, 11.25, PI), "par": Vector3(95, 11.25, PI), "ver": Vector3(11.25, 14, PI / 2),
}
const START := Vector3(9, 98.75, 0)

var spath: PackedVector2Array
var s_topx: float
var s_bbox: Rect2
var zones: Array[Rect2] = []
var gates := {}

# ---------- Car ----------
const L := 2.6
const REAR := 1.03
const FRONT := 3.523
const HALF := 0.874
const MAXS := 0.64
const STEER_RATE := 1.9
const RETURN_RATE := 1.6
const ACC := 2.4
const VMAX := 11.0
const REV_ACC := 1.6
const VREV := 3.0
const CREEP := 1.5
const CREEP_A := 1.0
const BRAKE := 6.5
const HAND := 9.0
const ROLL := 0.3
const G_SLOPE := 1.2
const MOUNT_V := 10.0 / 3.6

var local_pts: Array[Vector2] = []

var cx := 0.0
var cy := 0.0
var th := 0.0
var v := 0.0
var steer := 0.0
var gear := "D"
var dist_travelled := 0.0

# ---------- Test state ----------
var status := "run"          # run, fail, pass
var penalties := true
var paused := false
var t := 0.0
var pts := 0
var log_items: Array = []
var done := {}
var gate_state := {}
var park_prog := {}
var park_t := {}
var park_warn := {}
var slope := {}
var turn := {}
var zone_in: Array = []
var zone_judged: Array = []
var signal_side := ""         # "", "L", "R"
var sig_armed := false
var last_check := {"L": -99.0, "R": -99.0}
var last_contact := -99.0
var braking := false
var hand := false
var fail_title := ""
var fail_msg := ""
var pf_title := ""
var pf_t := -99.0

# ---------- View ----------
var cam: Camera2D
var car_up := true
var zoom_mul := 1.0
var ui_stats: Label
var ui_tasks: Label
var ui_flash: Label
var ui_help: Label
var ui_overlay: Panel
var ui_overlay_title: Label
var ui_overlay_body: RichTextLabel
var flash_text := ""
var flash_until := 0.0
var flash_col := Color.WHITE
var font: Font


func _ready() -> void:
	font = ThemeDB.fallback_font
	_build_map()
	_build_ui()
	cam = Camera2D.new()
	cam.ignore_rotation = false
	cam.position_smoothing_enabled = false
	add_child(cam)
	cam.make_current()
	restart()


func _build_map() -> void:
	# S-course centre line: straight, then arcs of radius 6.5 m, then straight up to the top road.
	var pts_s := PackedVector2Array()
	var x := 112.0
	var y := 97.8
	var h := -PI / 2
	var R := 6.5
	var arc := PI / 3
	var segs := [[3.0, 0.0], [R * arc, 1 / R], [2 * R * arc, -1 / R], [2 * R * arc, 1 / R], [R * arc, -1 / R]]
	pts_s.append(Vector2(x, y))
	for sg in segs:
		var length: float = sg[0]
		var kv: float = sg[1]
		var n := int(ceil(length / 0.2))
		var ds := length / n
		for i in n:
			h += kv * ds / 2
			x += cos(h) * ds
			y += sin(h) * ds
			h += kv * ds / 2
			pts_s.append(Vector2(x, y))
	while y > 56.3:
		y -= 0.2
		pts_s.append(Vector2(x, y))
	spath = pts_s
	s_topx = spath[spath.size() - 1].x
	s_bbox = Rect2(spath[0], Vector2.ZERO)
	for p in spath:
		s_bbox = s_bbox.expand(p)
	s_bbox = s_bbox.grow(S_W / 2 + K + 0.5)

	zones = [
		Rect2(19, 97, 13, 7), Rect2(37, 50, 10, 7), Rect2(104, 97, 15, 7), Rect2(s_topx - 7, 50, 14, 7),
		Rect2(65, 6, 18, 7), Rect2(6, 23, 7, 13), Rect2(114, 6, 18, 7),
	]
	gates = {
		"crank": [Rect2(24, 90, 4, 3), Rect2(40, 60, 4, 3)],
		"s": [Rect2(107, 90.5, 10, 2.5), Rect2(s_topx - 4.5, 57.3, 9, 2.5)],
	}
	local_pts = [
		Vector2(-REAR, -HALF), Vector2(-REAR, HALF), Vector2(FRONT, -HALF), Vector2(FRONT, HALF),
		Vector2(FRONT, 0), Vector2(-REAR, 0), Vector2(0.4, -HALF), Vector2(0.4, HALF),
		Vector2(1.45, -HALF), Vector2(1.45, HALF), Vector2(2.6, -HALF), Vector2(2.6, HALF),
	]


func _build_ui() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)

	ui_stats = Label.new()
	ui_stats.position = Vector2(14, 10)
	ui_stats.add_theme_font_size_override("font_size", 22)
	ui_stats.add_theme_color_override("font_outline_color", Color.BLACK)
	ui_stats.add_theme_constant_override("outline_size", 6)
	layer.add_child(ui_stats)

	ui_tasks = Label.new()
	ui_tasks.position = Vector2(1000, 10)
	ui_tasks.add_theme_font_size_override("font_size", 18)
	ui_tasks.add_theme_color_override("font_outline_color", Color.BLACK)
	ui_tasks.add_theme_constant_override("outline_size", 6)
	layer.add_child(ui_tasks)

	ui_flash = Label.new()
	ui_flash.position = Vector2(0, 120)
	ui_flash.size = Vector2(1280, 40)
	ui_flash.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ui_flash.add_theme_font_size_override("font_size", 28)
	ui_flash.add_theme_color_override("font_outline_color", Color.BLACK)
	ui_flash.add_theme_constant_override("outline_size", 8)
	layer.add_child(ui_flash)

	ui_help = Label.new()
	ui_help.position = Vector2(14, 650)
	ui_help.add_theme_font_size_override("font_size", 15)
	ui_help.add_theme_color_override("font_outline_color", Color.BLACK)
	ui_help.add_theme_constant_override("outline_size", 5)
	ui_help.text = "W/S gas, brake   A/D steer   Space handbrake   R reverse   F drive   Z/X signal left, right   Q/E blind spot check   Backspace retry course\nC view   - / = zoom   Y penalties on/off   P pause   Enter restart"
	layer.add_child(ui_help)

	ui_overlay = Panel.new()
	ui_overlay.position = Vector2(340, 150)
	ui_overlay.size = Vector2(600, 420)
	ui_overlay.visible = false
	layer.add_child(ui_overlay)
	ui_overlay_title = Label.new()
	ui_overlay_title.position = Vector2(24, 18)
	ui_overlay_title.add_theme_font_size_override("font_size", 34)
	ui_overlay.add_child(ui_overlay_title)
	ui_overlay_body = RichTextLabel.new()
	ui_overlay_body.position = Vector2(24, 70)
	ui_overlay_body.size = Vector2(552, 330)
	ui_overlay_body.bbcode_enabled = true
	ui_overlay_body.add_theme_font_size_override("normal_font_size", 18)
	ui_overlay_body.add_theme_font_size_override("bold_font_size", 18)
	ui_overlay.add_child(ui_overlay_body)


# ---------- Geometry helpers ----------
func to_world(lx: float, ly: float) -> Vector2:
	var c := cos(th)
	var s := sin(th)
	return Vector2(cx + lx * c - ly * s, cy + lx * s + ly * c)


func mid() -> Vector2:
	return to_world(1.45, 0.0)


func ang_diff(a: float, b: float) -> float:
	return absf(wrapf(a - b, -PI, PI))


func in_rect(p: Vector2, r: Rect2) -> bool:
	return p.x >= r.position.x and p.x <= r.end.x and p.y >= r.position.y and p.y <= r.end.y


func dist_to_spath(p: Vector2) -> float:
	if not s_bbox.has_point(p):
		return INF
	var best := INF
	for i in range(0, spath.size() - 1):
		var a := spath[i]
		var b := spath[i + 1]
		var ab := b - a
		var l2 := ab.length_squared()
		var tt := 0.0
		if l2 > 0.0:
			tt = clampf((p - a).dot(ab) / l2, 0.0, 1.0)
		var d := p.distance_to(a + ab * tt)
		if d < best:
			best = d
	return best


# 2 asphalt, 1 kerb, 0 grass
func sample(p: Vector2) -> int:
	for r in RECTS:
		if p.x >= r.position.x and p.x < r.end.x and p.y >= r.position.y and p.y < r.end.y:
			return 2
	var d := dist_to_spath(p)
	if d <= S_W / 2:
		return 2
	for r in RECTS:
		if r.grow(K).has_point(p):
			return 1
	if d <= S_W / 2 + K:
		return 1
	return 0


func in_crank(p: Vector2) -> bool:
	for r in CRANK_RECTS:
		if in_rect(p, r):
			return true
	return false


func near_s(p: Vector2) -> bool:
	return dist_to_spath(p) < S_W / 2 + 1.2


func fmt_t(sec: float) -> String:
	return "%d:%02d" % [int(sec / 60), int(sec) % 60]


# ---------- Game state ----------
func restart() -> void:
	cx = START.x
	cy = START.y
	th = START.z
	v = 0.0
	steer = 0.0
	gear = "D"
	dist_travelled = 0.0
	status = "run"
	t = 0.0
	pts = 0
	log_items = []
	for k in ORDER:
		done[k] = false
	gate_state = {"crank": -1, "s": -1}      # -1 = none, 0 / 1 = last gate touched
	park_prog = {"par": 0.0, "ver": 0.0}
	park_t = {"par": -1.0, "ver": -1.0}
	park_warn = {"par": false, "ver": false}
	_reset_slope()
	turn = {"inside": false, "entry_th": 0.0, "used_r": false}
	zone_in = []
	zone_judged = []
	for z in zones:
		zone_in.append(false)
		zone_judged.append(false)
	signal_side = ""
	sig_armed = false
	last_check = {"L": -99.0, "R": -99.0}
	last_contact = -99.0
	paused = false
	ui_overlay.visible = false
	_snap_camera()


func _reset_slope() -> void:
	slope = {"still": 0.0, "valid": false, "track": false, "ref": 0.0, "pen": false, "warned": false, "out": false}


func next_task() -> String:
	for k in ORDER:
		if not done[k]:
			return k
	return ""


func retry_checkpoint() -> void:
	var k := next_task()
	if k == "" or status != "run":
		return
	var a: Vector3 = APPROACH[k]
	cx = a.x
	cy = a.y
	th = a.z
	v = 0.0
	steer = 0.0
	gear = "D"
	gate_state = {"crank": -1, "s": -1}
	_reset_slope()
	turn = {"inside": false, "entry_th": 0.0, "used_r": false}
	park_prog = {"par": 0.0, "ver": 0.0}
	signal_side = ""
	_snap_camera()
	flash_msg("Back at: " + NAMES[k], "info", 1.4)


func flash_msg(text: String, kind := "info", dur := 1.8) -> void:
	flash_text = text
	flash_until = Time.get_ticks_msec() / 1000.0 + dur
	match kind:
		"bad":
			flash_col = Color("ff6b5e")
		"ok":
			flash_col = Color("5ee08a")
		_:
			flash_col = Color("ffffff")


func add_demerit(n: int, text: String) -> void:
	if status != "run":
		return
	var m := mid()
	if not penalties:
		log_items.append({"t": t, "text": text + " (practice)", "n": 0, "pos": m})
		return
	pts += n
	log_items.append({"t": t, "text": text, "n": n, "pos": m})
	if pts > 18:
		fail("Over the demerit limit", "You reached %d points. The test fails above 18 points." % pts)


func fail(title: String, msg: String) -> void:
	if status != "run":
		return
	if not penalties:
		if pf_title == title and t - pf_t < 3.0:
			return
		pf_title = title
		pf_t = t
		log_items.append({"t": t, "text": title + " (would fail the test)", "n": 0, "pos": mid()})
		flash_msg(title.to_upper() + ": WOULD FAIL", "bad", 2.2)
		return
	status = "fail"
	v = 0.0
	fail_title = title
	fail_msg = msg
	_show_overlay("Test failed", "[b]%s.[/b] %s\n\n%s\n\nPress Enter to restart." % [title, msg, _log_text()])


func complete(key: String) -> void:
	if done[key]:
		return
	done[key] = true
	flash_msg(NAMES[key] + " complete", "ok", 1.8)
	var all_done := true
	for k in ORDER:
		if not done[k]:
			all_done = false
	if all_done and status == "run":
		status = "pass"
		var head := "Circuit complete"
		var body := "All six courses done in %s with [b]%d demerit point%s[/b]. The limit is 18." % [fmt_t(t), pts, "" if pts == 1 else "s"]
		if not penalties:
			head = "Practice run complete"
			body = "All six courses done in %s. Penalties were off, so this run was not scored." % fmt_t(t)
		_show_overlay(head, body + "\n\n" + _log_text() + "\n\nPress Enter to restart.")


func _log_text() -> String:
	if log_items.is_empty():
		return "No faults."
	var lines: PackedStringArray = []
	for i in log_items.size():
		var it: Dictionary = log_items[i]
		lines.append("%d. %s  %s  +%d" % [i + 1, fmt_t(it["t"]), it["text"], it["n"]])
	return "\n".join(lines)


func _show_overlay(title: String, body: String) -> void:
	ui_overlay_title.text = title
	ui_overlay_body.text = body
	ui_overlay.visible = true


# ---------- Input ----------
func _unhandled_key_input(event: InputEvent) -> void:
	var e := event as InputEventKey
	if e == null or not e.pressed or e.echo:
		return
	match e.physical_keycode:
		KEY_R:
			shift_gear("R")
		KEY_F:
			shift_gear("D")
		KEY_Q:
			if status == "run":
				last_check["L"] = t
		KEY_E:
			if status == "run":
				last_check["R"] = t
		KEY_Z:
			toggle_signal("L")
		KEY_X:
			toggle_signal("R")
		KEY_C:
			car_up = not car_up
			_snap_camera()
		KEY_MINUS:
			zoom_mul = maxf(0.5, zoom_mul / 1.15)
		KEY_EQUAL:
			zoom_mul = minf(2.2, zoom_mul * 1.15)
		KEY_Y:
			penalties = not penalties
			flash_msg("Penalties on" if penalties else "Penalties off (practice)", "info", 1.6)
		KEY_P:
			if status == "run":
				paused = not paused
				if paused:
					_show_overlay("Paused", "Press P to continue.")
				else:
					ui_overlay.visible = false
		KEY_ENTER:
			restart()
		KEY_BACKSPACE:
			retry_checkpoint()


func _input(event: InputEvent) -> void:
	var mb := event as InputEventMouseButton
	if mb and mb.pressed:
		if mb.button_index == MOUSE_BUTTON_WHEEL_UP:
			zoom_mul = minf(2.2, zoom_mul * 1.1)
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			zoom_mul = maxf(0.5, zoom_mul / 1.1)


func shift_gear(g: String) -> void:
	if status != "run" or gear == g:
		return
	if absf(v) > 0.3:
		flash_msg("Stop the car before changing gear", "info", 1.6)
		return
	gear = g
	flash_msg("Gear: R (reverse)" if g == "R" else "Gear: D (drive)", "info", 1.1)


func toggle_signal(side: String) -> void:
	if status != "run":
		return
	signal_side = "" if signal_side == side else side
	sig_armed = false


func key(code: Key) -> bool:
	return Input.is_physical_key_pressed(code)


# ---------- Simulation ----------
func _physics_process(delta: float) -> void:
	if status == "run" and not paused:
		t += delta
		physics(delta)
		if status == "run":
			rules(delta)
	_update_camera()


func physics(dt: float) -> void:
	var up := key(KEY_W) or key(KEY_UP)
	var dn := key(KEY_S) or key(KEY_DOWN)
	var lf := key(KEY_A) or key(KEY_LEFT)
	var rt := key(KEY_D) or key(KEY_RIGHT)
	hand = key(KEY_SPACE)

	if lf and not rt:
		steer = maxf(-MAXS, steer - STEER_RATE * dt)
	elif rt and not lf:
		steer = minf(MAXS, steer + STEER_RATE * dt)
	else:
		var r := RETURN_RATE * dt
		if absf(steer) <= r:
			steer = 0.0
		else:
			steer -= signf(steer) * r

	# signal cancels itself after the wheel has turned that way and come back
	if signal_side != "":
		var s := steer * (-1.0 if signal_side == "L" else 1.0)
		if s > 0.4 * MAXS:
			sig_armed = true
		elif sig_armed and s < 0.08 * MAXS:
			signal_side = ""
			sig_armed = false

	var on_slope := in_rect(mid(), SLOPE_RECT)
	var ag := G_SLOPE * sin(th) if on_slope else 0.0     # gravity pulls toward +y (downhill)
	var a := 0.0
	var f := ROLL
	var brk := false
	if gear == "D":
		if up:
			if v < VMAX:
				a += ACC * (1.0 - maxf(0.0, v) / VMAX * 0.6)
		elif not dn and v < CREEP:
			a += CREEP_A
	else:
		if up:
			if v > -VREV:
				a -= REV_ACC
		elif not dn and v > -CREEP:
			a -= CREEP_A
	if dn:
		f += BRAKE
		brk = true
	if hand:
		f += HAND
	braking = brk or hand

	var nv := v + (a + ag) * dt
	var fd := f * dt
	if absf(nv) <= fd:
		nv = 0.0
	else:
		nv -= signf(nv) * fd

	var px := cx
	var py := cy
	var pth := th
	th += nv / L * tan(steer) * dt
	cx += nv * cos(th) * dt
	cy += nv * sin(th) * dt

	var hit := false
	for lp in local_pts:
		if sample(to_world(lp.x, lp.y)) < 2:
			hit = true
			break
	if hit:
		if absf(nv) > MOUNT_V:
			v = nv
			fail("Mounted the kerb", "You hit the kerb at %d km/h. Any kerb contact above 10 km/h counts as mounting." % roundi(absf(nv) * 3.6))
			if status != "run":
				return
		cx = px
		cy = py
		th = pth
		nv = 0.0
		if t - last_contact > 0.8:
			add_demerit(10, "Struck kerb")
			flash_msg("KERB STRUCK  +10", "bad", 1.8)
		last_contact = t
	v = nv
	dist_travelled += absf(nv) * dt


func rules(dt: float) -> void:
	var m := mid()
	var front := to_world(FRONT, 0.0)

	# blind spot and signal checks before turning
	for i in zones.size():
		var inside := in_rect(m, zones[i])
		if inside and not zone_in[i]:
			zone_judged[i] = false
		zone_in[i] = inside
		if inside and not zone_judged[i] and absf(v) > 0.3 and absf(steer) > 0.55 * MAXS:
			zone_judged[i] = true
			var side := "L" if steer < 0 else "R"
			var word := "left" if side == "L" else "right"
			if t - last_check[side] < 6.0:
				flash_msg("Blind spot checked", "ok", 1.2)
			else:
				add_demerit(4, "No %s blind spot check before turning" % word)
				flash_msg("FAILED TO CHECK BLIND SPOT  +4", "bad", 1.8)
			if signal_side != side:
				add_demerit(2, "No %s signal before turning" % word)
				flash_msg("FAILED TO SIGNAL  +2", "bad", 1.8)

	# crank and S-course: drive end to end
	_gate("crank", m, in_crank)
	_gate("s", m, near_s)

	# parking
	var corners: Array[Vector2] = []
	for lp in local_pts:
		corners.append(to_world(lp.x, lp.y))
	_park("par", PAR_LOT, [0.0, PI], 0.21, m, corners, dt)
	_park("ver", VER_LOT, [VER_H], 0.26, m, corners, dt)
	if status != "run":
		return

	# slope
	if in_rect(m, SLOPE_RECT):
		if gear == "D":
			var prog := -front.y
			if absf(v) < 0.03:
				slope["still"] += dt
			else:
				slope["still"] = 0.0
			if not slope["track"] and v <= 0.03:
				slope["track"] = true
				slope["ref"] = prog
			if slope["still"] > 0.6 and not slope["valid"] and front.y >= STOP_LINE_Y - 0.6 and front.y <= STOP_LINE_Y + 3.3 and ang_diff(th, -PI / 2) < 0.5:
				slope["valid"] = true
				flash_msg("Stopped at the line. Now move off without rolling back.", "ok", 2.4)
			if slope["track"]:
				if prog > slope["ref"]:
					slope["ref"] = prog
				if not slope["out"] and slope["ref"] - prog >= 1.0:
					slope["out"] = true
					fail("Rolled back on the slope", "You rolled back 1 m or more. In the TP test that is an immediate fail.")
					return
				if not slope["pen"] and slope["ref"] - prog > 0.5:
					slope["pen"] = true
					add_demerit(2, "Rolled back on slope (under 1 m)")
					flash_msg("ROLLED BACK ON SLOPE  +2", "bad", 1.8)
			if front.y < CREST_Y + 0.5 and not done["slope"]:
				if slope["valid"]:
					complete("slope")
				elif not slope["warned"]:
					slope["warned"] = true
					flash_msg("Slope not counted. Stop with your front bumper at the yellow line.", "info", 2.8)
		else:
			slope["still"] = 0.0
			slope["track"] = false
	elif slope["track"] or slope["valid"] or slope["warned"] or slope["pen"] or slope["still"] > 0.0:
		_reset_slope()

	# directional change
	if in_rect(m, TURN_RECT) and m.y > TURN_MOUTH + 3.0:
		if not turn["inside"]:
			turn["inside"] = true
			turn["entry_th"] = th
			turn["used_r"] = false
		if gear == "R" and v < -0.1:
			turn["used_r"] = true
	if turn["inside"] and m.y < TURN_MOUTH + 1.5:
		turn["inside"] = false
		if not done["turn"]:
			if turn["used_r"] and ang_diff(th, turn["entry_th"]) > 2.4:
				complete("turn")
			else:
				flash_msg("Directional change not counted. Turn around using reverse.", "info", 2.4)


func _gate(key_name: String, m: Vector2, region: Callable) -> void:
	var g0: Rect2 = gates[key_name][0]
	var g1: Rect2 = gates[key_name][1]
	var st: int = gate_state[key_name]
	if in_rect(m, g0):
		if st == 1:
			complete(key_name)
		gate_state[key_name] = 0
	elif in_rect(m, g1):
		if st == 0:
			complete(key_name)
		gate_state[key_name] = 1
	elif not region.call(m):
		gate_state[key_name] = -1


func _park(key_name: String, r: Rect2, angles: Array, tol: float, m: Vector2, corners: Array[Vector2], dt: float) -> void:
	if done[key_name]:
		return
	var limit := 300.0 if key_name == "par" else 180.0
	if park_t[key_name] < 0.0 and penalties and gear == "R":
		var dx := maxf(maxf(r.position.x - m.x, 0.0), m.x - r.end.x)
		var dy := maxf(maxf(r.position.y - m.y, 0.0), m.y - r.end.y)
		if Vector2(dx, dy).length() < 8.0:
			park_t[key_name] = t
			flash_msg("%s: %d minute limit started" % [NAMES[key_name], int(limit / 60)], "info", 2.2)
	if park_t[key_name] >= 0.0:
		var left: float = limit - (t - park_t[key_name])
		if left <= 0.0:
			fail("Parking took too long", "%s took more than %d minutes. In the TP test that is an immediate fail." % [NAMES[key_name], int(limit / 60)])
			return
		if left <= 60.0 and not park_warn[key_name]:
			park_warn[key_name] = true
			flash_msg("%s: 1 minute left" % NAMES[key_name], "bad", 2.2)
	var inside := true
	for p in corners:
		if p.x < r.position.x - 0.05 or p.x > r.end.x + 0.05 or p.y < r.position.y - 0.05 or p.y > r.end.y + 0.05:
			inside = false
			break
	var aligned := false
	for a in angles:
		if ang_diff(th, a) < tol:
			aligned = true
	if inside and aligned and absf(v) < 0.03:
		if park_prog[key_name] == 0.0:
			flash_msg("In the lot. Hold still...", "info", 1.4)
		park_prog[key_name] += dt
		if park_prog[key_name] > 1.5:
			complete(key_name)
	else:
		park_prog[key_name] = 0.0


# ---------- Camera and HUD ----------
func _ppm() -> float:
	var vp := get_viewport_rect().size
	return clampf(minf(vp.x, vp.y) / 30.0, 9.0, 40.0) * zoom_mul


func _snap_camera() -> void:
	_update_camera()


func _update_camera() -> void:
	if cam == null:
		return
	var m := mid()
	var z := _ppm()
	cam.position = m
	cam.zoom = Vector2(z, z)
	cam.rotation = (th + PI / 2) if car_up else 0.0
	_update_ui()
	queue_redraw()


func _update_ui() -> void:
	ui_stats.text = "%d km/h   Gear %s   %s\nDemerits %d / 18   Time %s%s" % [
		roundi(absf(v) * 3.6), gear, "Handbrake" if hand else "", pts, fmt_t(t),
		"" if penalties else "   (practice, not scored)",
	]
	var lines := PackedStringArray()
	var nxt := next_task()
	for i in ORDER.size():
		var k: String = ORDER[i]
		var mark := "[x]" if done[k] else ("[>]" if k == nxt else "[ ]")
		lines.append("%s %d. %s" % [mark, i + 1, NAMES[k]])
	ui_tasks.text = "\n".join(lines)
	if Time.get_ticks_msec() / 1000.0 < flash_until:
		ui_flash.text = flash_text
		ui_flash.add_theme_color_override("font_color", flash_col)
	else:
		ui_flash.text = ""


# ---------- Drawing ----------
func label(text: String, pos: Vector2, size: float, col := Color(1, 1, 1, 0.85)) -> void:
	var fs := 48
	var sc := size / float(fs)
	draw_set_transform(pos, 0.0, Vector2(sc, sc))
	var w := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
	draw_string(font, Vector2(-w / 2.0, fs * 0.35), text, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, col)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func dashed_line(a: Vector2, b: Vector2, width: float, col: Color, on := 1.2, off := 1.2) -> void:
	var total := a.distance_to(b)
	var dir := (b - a) / total
	var d := 0.0
	while d < total:
		var e := minf(d + on, total)
		draw_line(a + dir * d, a + dir * e, col, width)
		d += on + off


func _draw() -> void:
	# grass
	draw_rect(Rect2(-40, -40, WW + 80, WH + 80), Color("4a893c"))
	for gx in range(0, int(WW), 10):
		draw_rect(Rect2(gx, 0, 5, WH), Color("518f42"))
	draw_rect(Rect2(0, 0, WW, WH), Color(0, 0, 0, 0), false, 0.2)

	# test centre building
	draw_rect(Rect2(61, 71, 30, 16), Color(0, 0, 0, 0.25))
	draw_rect(Rect2(60, 70, 30, 16), Color("c8c2b4"))
	draw_rect(Rect2(60, 70, 30, 2.2), Color("a9a294"))
	draw_rect(Rect2(60, 83.8, 30, 2.2), Color("a9a294"))
	label("TEST CENTRE", Vector2(75, 78), 2.6, Color(0.1, 0.1, 0.1, 0.7))

	# kerbs (yellow band around every road) then asphalt on top
	var kerb_col := Color("e7b80d")
	for r in RECTS:
		draw_rect(r.grow(K), kerb_col)
	draw_polyline(spath, kerb_col, S_W + 2 * K)
	var asph := Color("3c4047")
	for r in RECTS:
		draw_rect(r, asph)
	draw_polyline(spath, asph, S_W)

	# centre dashes
	var dash_col := Color(1, 1, 1, 0.55)
	for seg in [[14, 100.5, 146, 100.5], [14, 9.5, 146, 9.5], [9.5, 14, 9.5, 96], [150.5, 14, 150.5, 63], [150.5, 93, 150.5, 96], [14, 53.5, 146, 53.5]]:
		dashed_line(Vector2(seg[0], seg[1]), Vector2(seg[2], seg[3]), 0.12, dash_col)

	# lots
	var white := Color("f2f2f2")
	draw_polyline(PackedVector2Array([PAR_LOT.position + Vector2(0.1, 0), PAR_LOT.position + Vector2(0.1, PAR_LOT.size.y - 0.1), PAR_LOT.end - Vector2(0.1, 0.1), PAR_LOT.position + Vector2(PAR_LOT.size.x - 0.1, 0)]), white, 0.12)
	draw_polyline(PackedVector2Array([VER_LOT.position + Vector2(0, 0.1), VER_LOT.position + Vector2(VER_LOT.size.x - 0.1, 0.1), VER_LOT.end - Vector2(0.1, 0.1), VER_LOT.position + Vector2(0, VER_LOT.size.y - 0.1)]), white, 0.12)

	# course tint and labels
	var tint := Color(0.96, 0.79, 0.08, 0.13)
	for r in CRANK_RECTS:
		draw_rect(r, tint)
	draw_polyline(spath, tint, S_W)
	draw_rect(TURN_RECT, tint)
	draw_rect(SLOPE_RECT, tint)
	draw_line(Vector2(SLOPE_RECT.position.x, STOP_LINE_Y), Vector2(SLOPE_RECT.end.x, STOP_LINE_Y), Color("f6c915"), 0.3)
	draw_rect(PAR_LOT, Color(0.96, 0.79, 0.08, 0.28))
	draw_rect(VER_LOT, Color(0.96, 0.79, 0.08, 0.28))
	label("CRANK COURSE", Vector2(34, 88), 2.4)
	label("S-COURSE", Vector2(129, 78), 2.4)
	label("SLOPE", Vector2(140.5, 78), 2.4)
	label("DIRECTIONAL CHANGE", Vector2(122.7, 35.5), 2.0)
	label("PARALLEL PARKING", Vector2(73.7, 18.6), 2.0)
	label("VERTICAL PARKING", Vector2(24, 32.5), 1.8)
	label("PRACTICE TEST CIRCUIT", Vector2(72, 33), 4.0, Color(1, 1, 1, 0.35))

	# blind spot zones, faint
	for z in zones:
		draw_rect(z, Color(0.3, 0.6, 1.0, 0.12))

	_draw_guide()
	_draw_car()


func _draw_guide() -> void:
	var nxt := next_task()
	if nxt == "" or status != "run":
		return
	var target: Vector2 = TARGETS[nxt]
	var m := mid()
	var d := m.distance_to(target)
	var pulse := 0.25 * sin(Time.get_ticks_msec() / 250.0)
	draw_arc(target, 1.6 + pulse, 0.0, TAU, 32, Color("f6c915"), 0.18)
	if d < 9.0:
		return
	var ang := (target - m).angle()
	var p := m + Vector2.from_angle(ang) * 4.2
	var pts_a := PackedVector2Array([
		p + Vector2(0.9, 0).rotated(ang), p + Vector2(-0.5, -0.6).rotated(ang),
		p + Vector2(-0.2, 0).rotated(ang), p + Vector2(-0.5, 0.6).rotated(ang),
	])
	draw_colored_polygon(pts_a, Color("f6c915"))


func _draw_car() -> void:
	draw_set_transform(Vector2(cx, cy), th, Vector2.ONE)
	# shadow
	draw_rect(Rect2(-REAR + 0.1, -HALF + 0.15, FRONT + REAR, HALF * 2), Color(0, 0, 0, 0.3))
	# wheels
	var wheel := Color("111111")
	var rear_x := -REAR + 0.5
	var front_x := rear_x + L
	draw_rect(Rect2(rear_x - 0.35, -HALF - 0.05, 0.7, 0.28), wheel)
	draw_rect(Rect2(rear_x - 0.35, HALF - 0.23, 0.7, 0.28), wheel)
	for sy in [-1.0, 1.0]:
		draw_set_transform(Vector2(cx, cy) + Vector2(front_x, sy * (HALF - 0.09)).rotated(th), th + steer, Vector2.ONE)
		draw_rect(Rect2(-0.35, -0.14, 0.7, 0.28), wheel)
	draw_set_transform(Vector2(cx, cy), th, Vector2.ONE)
	# body
	draw_rect(Rect2(-REAR, -HALF, FRONT + REAR, HALF * 2), Color("d83a3a"))
	draw_rect(Rect2(-REAR, -HALF, FRONT + REAR, HALF * 2), Color(0, 0, 0, 0.4), false, 0.05)
	# glass: windscreen and rear window
	var glass := Color("26323f")
	draw_colored_polygon(PackedVector2Array([Vector2(1.4, -0.72), Vector2(2.0, -0.64), Vector2(2.0, 0.64), Vector2(1.4, 0.72)]), glass)
	draw_colored_polygon(PackedVector2Array([Vector2(-0.35, -0.66), Vector2(-0.05, -0.72), Vector2(-0.05, 0.72), Vector2(-0.35, 0.66)]), glass)
	draw_rect(Rect2(0.0, -0.7, 1.4, 1.4), Color(1, 1, 1, 0.18))
	# lights
	draw_rect(Rect2(FRONT - 0.15, -HALF + 0.1, 0.15, 0.3), Color("fff7c4"))
	draw_rect(Rect2(FRONT - 0.15, HALF - 0.4, 0.15, 0.3), Color("fff7c4"))
	var tail := Color("ff3b3b") if braking else Color("8f1c24")
	draw_rect(Rect2(-REAR, -HALF + 0.1, 0.15, 0.3), tail)
	draw_rect(Rect2(-REAR, HALF - 0.4, 0.15, 0.3), tail)
	# indicators
	if signal_side != "" and int(Time.get_ticks_msec() / 380) % 2 == 0:
		var sy := -1.0 if signal_side == "L" else 1.0
		var oy := -HALF - 0.05 if sy < 0 else HALF - 0.15
		draw_rect(Rect2(FRONT - 0.5, oy, 0.4, 0.2), Color("ffb020"))
		draw_rect(Rect2(-REAR, oy, 0.4, 0.2), Color("ffb020"))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
