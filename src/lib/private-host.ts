/** This computer, or an address that only exists inside a home or office network. */
export const isPrivateHost = (hostname: string) =>
  hostname === "localhost" ||
  (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) &&
    /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(hostname));
