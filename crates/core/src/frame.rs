//! A picture of one display, and the smaller copies sent to a model or shown in the app.

use std::io::Cursor;

use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, ImageFormat, RgbaImage};

use crate::desktop::DesktopError;
use crate::geometry::{Display, Size};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Frame {
    display: Display,
    image: RgbaImage,
}

impl Frame {
    /// `rgba` is four bytes a pixel, row by row from the top.
    pub fn new(display: Display, size: Size, rgba: Vec<u8>) -> Result<Self, DesktopError> {
        let image = RgbaImage::from_raw(size.width, size.height, rgba)
            .filter(|image| image.len() == 4 * size.width as usize * size.height as usize)
            .ok_or_else(|| DesktopError::Capture(format!("the picture is not {}×{} pixels", size.width, size.height)))?;
        Ok(Self { display, image })
    }

    /// The display this is a picture of.
    pub fn display(&self) -> Display {
        self.display
    }

    pub fn size(&self) -> Size {
        Size::new(self.image.width(), self.image.height())
    }

    pub fn rgba(&self) -> &[u8] {
        self.image.as_raw()
    }

    /// The same picture, at most `max_width` wide. A frame that already fits is returned as it is.
    pub fn fit_width(self, max_width: u32) -> Self {
        let Size { width, height } = self.size();
        if width <= max_width || max_width == 0 {
            return self;
        }
        let scaled_height = (u64::from(height) * u64::from(max_width) / u64::from(width)).max(1);
        let image = image::imageops::resize(&self.image, max_width, scaled_height as u32, FilterType::Triangle);
        Self {
            display: self.display,
            image,
        }
    }

    /// `quality` is 1 to 100.
    pub fn jpeg(&self, quality: u8) -> Result<Vec<u8>, DesktopError> {
        let mut bytes = Vec::new();
        // JPEG has no transparency, and a screen has none to keep.
        DynamicImage::ImageRgba8(self.image.clone())
            .into_rgb8()
            .write_with_encoder(JpegEncoder::new_with_quality(&mut bytes, quality.clamp(1, 100)))
            .map_err(|error| DesktopError::Capture(error.to_string()))?;
        Ok(bytes)
    }

    pub fn png(&self) -> Result<Vec<u8>, DesktopError> {
        let mut bytes = Cursor::new(Vec::new());
        self.image
            .write_to(&mut bytes, ImageFormat::Png)
            .map_err(|error| DesktopError::Capture(error.to_string()))?;
        Ok(bytes.into_inner())
    }
}
