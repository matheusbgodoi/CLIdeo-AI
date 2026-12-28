"""Beauty, depth and normal of one frame of a saved Cycles study: the passes a comp and a reviewer ask for."""

from pathlib import Path
import sys
import bpy

frame, out = int(sys.argv[-2]), Path(sys.argv[-1])
scene = bpy.context.scene
scene.frame_set(frame)
scene.render.resolution_percentage = 100
scene.render.resolution_x, scene.render.resolution_y = 640, 360
layer = scene.view_layers[0]
layer.use_pass_z = layer.use_pass_normal = True
tree = bpy.data.node_groups.new("Passes", "CompositorNodeTree")
tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
scene.compositing_node_group = tree
layers, end = tree.nodes.new("CompositorNodeRLayers"), tree.nodes.new("NodeGroupOutput")
depth = tree.nodes.new("ShaderNodeMapRange")
near = (scene.camera.location.length - 2.6, scene.camera.location.length + 3.4)
for key, value in {"From Min": near[0], "From Max": near[1], "To Min": 1.0, "To Max": 0.02}.items():
    depth.inputs[key].default_value = value
tree.links.new(layers.outputs["Depth"], depth.inputs["Value"])
shift = tree.nodes.new("ShaderNodeVectorMath")
shift.operation = "MULTIPLY_ADD"
shift.inputs[1].default_value = shift.inputs[2].default_value = (0.5, 0.5, 0.5)
tree.links.new(layers.outputs["Normal"], shift.inputs[0])
look = scene.view_settings.view_transform
for name, socket in (("beauty", layers.outputs["Image"]), ("depth", depth.outputs[0]), ("normal", shift.outputs[0])):
    tree.links.new(socket, end.inputs[0])
    scene.view_settings.view_transform = look if name == "beauty" else "Raw"
    scene.render.filepath = str(out / f"{name}.png")
    bpy.ops.render.render(write_still=True)
