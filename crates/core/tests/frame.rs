use opendive_core::{DesktopError, Display, Frame, Point, Size};

const DISPLAY: Display = Display {
    id: 1,
    origin: Point::new(0, 0),
    size: Size::new(400, 200),
    primary: true,
};

fn frame(size: Size) -> Frame {
    Frame::new(DISPLAY, size, vec![200; 4 * size.width as usize * size.height as usize]).unwrap()
}

#[test]
fn a_frame_knows_its_size_and_its_display() {
    let frame = frame(Size::new(400, 200));

    assert_eq!(frame.size(), Size::new(400, 200));
    assert_eq!(frame.display(), DISPLAY);
    assert_eq!(frame.rgba().len(), 4 * 400 * 200);
}

#[test]
fn pixels_that_do_not_fill_the_size_are_refused() {
    for bytes in [0, 4 * 400 * 200 - 1, 4 * 400 * 200 + 4] {
        let error = Frame::new(DISPLAY, Size::new(400, 200), vec![0; bytes]).unwrap_err();
        assert_eq!(error, DesktopError::Capture("the picture is not 400×200 pixels".into()));
    }
}

#[test]
fn a_frame_that_fits_is_left_as_it_is() {
    assert_eq!(frame(Size::new(400, 200)).fit_width(400).size(), Size::new(400, 200));
    assert_eq!(frame(Size::new(400, 200)).fit_width(1280).size(), Size::new(400, 200));
    assert_eq!(frame(Size::new(400, 200)).fit_width(0).size(), Size::new(400, 200));
}

#[test]
fn a_wide_frame_is_scaled_down_in_proportion() {
    let scaled = frame(Size::new(400, 200)).fit_width(100);

    assert_eq!(scaled.size(), Size::new(100, 50));
    assert_eq!(scaled.display(), DISPLAY);
    assert_eq!(frame(Size::new(400, 3)).fit_width(10).size(), Size::new(10, 1));
}

#[test]
fn it_encodes_as_jpeg_and_png_of_the_same_size() {
    let frame = frame(Size::new(40, 20));

    for bytes in [
        frame.jpeg(70).unwrap(),
        frame.png().unwrap(),
        frame.jpeg(0).unwrap(),
        frame.jpeg(255).unwrap(),
    ] {
        let decoded = image::load_from_memory(&bytes).unwrap();
        assert_eq!((decoded.width(), decoded.height()), (40, 20));
    }
    assert!(frame.jpeg(70).unwrap().starts_with(&[0xFF, 0xD8]));
    assert!(frame.png().unwrap().starts_with(b"\x89PNG"));
}
