//! The address of a server a person runs or rents, checked before a key or a picture goes there.

use std::net::IpAddr;

use url::{Host, Url};

/// What is at the end of an address copied whole from a server's guide.
const CHAT: &str = "/chat/completions";

/// The address as it is kept: with no space around it, no slash at the end and no
/// `/chat/completions`. `Err` is what to write instead, in words for a person.
pub(crate) fn checked(written: &str) -> Result<String, &'static str> {
    let written = written.trim();
    if written.is_empty() {
        return Err("Write the server's address first.");
    }
    let url = Url::parse(written)
        .ok()
        .filter(|url| matches!(url.scheme(), "http" | "https"))
        .ok_or("Write the address whole, such as http://localhost:1234/v1")?;
    if !url.username().is_empty() || url.password().is_some() {
        return Err("Leave the name and password out of the address. A key goes in its own field.");
    }
    if url.query().is_some() || url.fragment().is_some() {
        return Err("Leave out the ? or # in the address, and what comes after it.");
    }
    if url.scheme() == "http" && !on_this_computer(&url) {
        return Err("Use https:// for a server on another computer. Only one on this computer can use http://");
    }
    let address = url.as_str().trim_end_matches('/');
    Ok(address.strip_suffix(CHAT).unwrap_or(address).trim_end_matches('/').to_owned())
}

/// Whether what is sent to `address` never leaves this computer.
pub(crate) fn is_local(address: &str) -> bool {
    Url::parse(address).is_ok_and(|url| on_this_computer(&url))
}

fn on_this_computer(url: &Url) -> bool {
    match url.host() {
        Some(Host::Domain(name)) => name == "localhost",
        Some(Host::Ipv4(ip)) => IpAddr::V4(ip).is_loopback(),
        Some(Host::Ipv6(ip)) => IpAddr::V6(ip).is_loopback(),
        None => false,
    }
}
