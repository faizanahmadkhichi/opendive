use opendive_core::{Display, FrameMap, OutsideFrame, Point, Size};

fn display(origin: Point, size: Size) -> Display {
    Display {
        id: 1,
        origin,
        size,
        primary: true,
    }
}

fn map(frame: Size, display_size: Size) -> FrameMap {
    FrameMap {
        frame,
        display: display(Point::new(0, 0), display_size),
    }
}

#[test]
fn a_frame_the_size_of_its_display_maps_each_pixel_to_itself() {
    let map = map(Size::new(1920, 1080), Size::new(1920, 1080));
    for place in [Point::new(0, 0), Point::new(640, 360), Point::new(1919, 1079)] {
        assert_eq!(map.to_screen(place), Ok(place));
    }
}

#[test]
fn a_smaller_frame_points_at_the_middle_of_the_patch_each_pixel_covers() {
    let map = map(Size::new(960, 540), Size::new(1920, 1080));
    assert_eq!(map.to_screen(Point::new(0, 0)), Ok(Point::new(1, 1)));
    assert_eq!(map.to_screen(Point::new(480, 270)), Ok(Point::new(961, 541)));
    assert_eq!(map.to_screen(Point::new(959, 539)), Ok(Point::new(1919, 1079)));
}

#[test]
fn a_frame_denser_than_its_display_stays_inside_it() {
    // A Retina-like display: 1920 units wide, pictured 3840 pixels wide.
    let map = map(Size::new(3840, 2160), Size::new(1920, 1080));
    assert_eq!(map.to_screen(Point::new(0, 0)), Ok(Point::new(0, 0)));
    assert_eq!(map.to_screen(Point::new(3839, 2159)), Ok(Point::new(1919, 1079)));
}

#[test]
fn a_display_left_of_the_main_one_has_negative_places() {
    let map = FrameMap {
        frame: Size::new(1280, 720),
        display: display(Point::new(-2560, 120), Size::new(2560, 1440)),
    };
    assert_eq!(map.to_screen(Point::new(0, 0)), Ok(Point::new(-2559, 121)));
    assert_eq!(map.to_screen(Point::new(1279, 719)), Ok(Point::new(-1, 1559)));
}

#[test]
fn a_place_off_the_frame_is_refused() {
    let map = map(Size::new(640, 360), Size::new(1920, 1080));
    for place in [Point::new(640, 10), Point::new(10, 360), Point::new(-1, 10), Point::new(10, -1)] {
        assert_eq!(
            map.to_screen(place),
            Err(OutsideFrame {
                at: place,
                frame: Size::new(640, 360)
            })
        );
        assert!(map.spot(place).is_err());
    }
    let error = map.to_screen(Point::new(700, 20)).unwrap_err();
    assert_eq!(error.to_string(), "(700, 20) is outside the 640×360 picture of the screen.");
}

#[test]
fn an_empty_frame_has_no_places() {
    let map = map(Size::new(0, 0), Size::new(1920, 1080));
    assert!(map.to_screen(Point::new(0, 0)).is_err());
}

#[test]
fn a_spot_is_a_fraction_of_the_display() {
    let map = map(Size::new(1000, 500), Size::new(2000, 1000));
    let spot = map.spot(Point::new(499, 249)).unwrap();
    assert!((spot.x - 0.4995).abs() < 1e-9);
    assert!((spot.y - 0.499).abs() < 1e-9);
    let corner = map.spot(Point::new(999, 499)).unwrap();
    assert!(corner.x < 1.0 && corner.y < 1.0);
}
