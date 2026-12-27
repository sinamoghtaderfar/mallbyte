from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image


def image(ext="png"):
    data = BytesIO()
    Image.new("RGB", (22, 16)).save(data, format={"png": "PNG", "jpg": "JPEG", "webp": "WEBP"}[ext])
    return SimpleUploadedFile(f"art.{ext}", data.getvalue(), content_type=f"image/{'jpeg' if ext == 'jpg' else ext}")
