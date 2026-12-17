/** Who is behind opendive, for the contact and legal pages. */
export interface Company {
  name: string;
  email: string;
  address: string;
  /** Whose law the terms follow, e.g. "India". */
  country: string;
}

const read = (value: string | undefined) => value?.trim() ?? "";

const { name, email, address, country }: Company = {
  name: read(process.env.COMPANY_NAME),
  email: read(process.env.COMPANY_EMAIL),
  address: read(process.env.COMPANY_ADDRESS),
  country: read(process.env.COMPANY_COUNTRY),
};

/**
 * From the settings (web/.env.example), read while building. Null unless all four are there: then the
 * site has no contact or legal pages, so a copy of it does not publish someone else's.
 */
export const COMPANY: Company | null = name && email && address && country ? { name, email, address, country } : null;
