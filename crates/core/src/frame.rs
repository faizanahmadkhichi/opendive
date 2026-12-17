//! A picture of one display, and the smaller copies sent to a model or shown in the app.

use std::io::Cursor;

use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, ImageFormat, RgbaImage};

use crate::desktop::DesktopError;
use crate::geometry::{Display, Point, Size};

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

    /// The same picture at exactly this size, whatever it was. A display pictured at twice
    /// its units, as a Retina one is, comes back to its units, so pictures of several
    /// displays can be laid side by side in one set of units.
    pub fn resized_to(self, size: Size) -> Self {
        if self.size() == size {
            return self;
        }
        let image = image::imageops::resize(&self.image, size.width, size.height, FilterType::Triangle);
        Self {
            display: self.display,
            image,
        }
    }

    /// Several displays' pictures as one picture of the whole desktop: each laid at its own
    /// place, in its own units, on a canvas covering them all. The gaps between displays
    /// that do not touch are black, and nothing is there to click. The one picture's display
    /// is that canvas, so a place on it is a place on the desktop. One picture comes back
    /// as it is.
    pub fn stitched(frames: Vec<Frame>) -> Result<Self, DesktopError> {
        let mut frames = frames.into_iter();
        let Some(first) = frames.next() else {
            return Err(DesktopError::NoDisplay);
        };
        let frames: Vec<Frame> = std::iter::once(first).chain(frames).collect();
        if frames.len() == 1 {
            return Ok(frames.into_iter().next().expect("one frame"));
        }
        let origin = Point::new(
            frames.iter().map(|frame| frame.display.origin.x).min().expect("frames"),
            frames.iter().map(|frame| frame.display.origin.y).min().expect("frames"),
        );
        let far = |pick: fn(&Display) -> i64| frames.iter().map(|frame| pick(&frame.display)).max().expect("frames");
        let size = Size::new(
            u32::try_from(far(|d| i64::from(d.origin.x) + i64::from(d.size.width)) - i64::from(origin.x))
                .map_err(|_| DesktopError::Capture("the displays are too far apart".into()))?,
            u32::try_from(far(|d| i64::from(d.origin.y) + i64::from(d.size.height)) - i64::from(origin.y))
                .map_err(|_| DesktopError::Capture("the displays are too far apart".into()))?,
        );
        // Opaque black, so the gaps are plainly nothing rather than see-through.
        let mut canvas = RgbaImage::from_pixel(size.width, size.height, image::Rgba([0, 0, 0, 255]));
        for frame in &frames {
            let at = frame.display.origin;
            image::imageops::overlay(&mut canvas, &frame.image, i64::from(at.x - origin.x), i64::from(at.y - origin.y));
        }
        Ok(Self {
            display: Display {
                id: frames.iter().find(|frame| frame.display.primary).unwrap_or(&frames[0]).display.id,
                origin,
                size,
                primary: true,
            },
            image: canvas,
        })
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
