"""Small relief maps for the shed's upholstery, timber and castings."""
from PIL import Image, ImageChops


def relief(file, height, strength):
    """Centred differences wrap at the edges of a tile. Green points up."""
    def slope(x, y):
        return ImageChops.subtract(ImageChops.offset(height, x, y),
                                   ImageChops.offset(height, -x, -y), 1 / strength, 128)
    normal = Image.merge('RGB', (slope(1, 0), slope(0, -1), Image.new('L', height.size, 255)))
    normal.save(file, quality=90, subsampling=0, optimize=True)
