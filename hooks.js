module.exports = {
  checkAuthHeader: ({ context }) => {
    if (!context.headers.authorization) {
      return { status: "ERROR", message: "Authorization header is missing" };
    }
    return { status: "SUCCESS", message: "Authorized" };
  }
};