// apiCall(): one helper that every page uses to talk to the Flask API.
// It does three jobs so the pages don't have to repeat them:
//   1. adds the login token from localStorage to the request
//   2. turns the reply into a JS object
//   3. throws an Error with the API's message when the reply is not OK,
//      so a page can show it with try { ... } catch (e) { this.error = e.message }
//
// Example:  const treks = await apiCall("/api/user/treks");
//           await apiCall("/api/user/treks/3/book", "POST");

export async function apiCall(url, method = "GET", body = null) {
    const options = {
        method: method,
        headers: { "Content-Type": "application/json" },
    };

    // The token was saved by the login page. Every protected route needs it.
    const token = localStorage.getItem("token");
    if (token) {
        options.headers["Authorization"] = "Bearer " + token;
    }

    if (body) {
        options.body = JSON.stringify(body);   // fetch can only send text
    }

    const response = await fetch(url, options);

    // Some replies have no JSON body; fall back to an empty object.
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        // Our routes send {"message": ...}. Flask-JWT-Extended sends {"msg": ...}
        // (for example when the token has expired).
        throw new Error(data.message || data.msg || "Something went wrong");
    }
    return data;
}
