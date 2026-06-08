const express = require('express');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;

const DEFAULT_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "*/*",
    "Accept-Language": "en-US,en;q=0.9",
    "Connection": "keep-alive"
};

app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.header("Access-Control-Allow-Headers", "*");

    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }

    next();
});

app.get('/proxy', async (req, res) => {
    const { url: encodedUrl, headers: encodedHeaders } = req.query;

    if (!encodedUrl) {
        return res.status(400).send("Missing 'url' parameter");
    }

    try {
        const upstreamUrl = Buffer.from(
            decodeURIComponent(encodedUrl),
            'base64'
        ).toString('utf8');

        let extraHeaders = {};

        if (encodedHeaders) {
            extraHeaders = JSON.parse(
                Buffer.from(
                    decodeURIComponent(encodedHeaders),
                    'base64'
                ).toString('utf8')
            );
        }

        const mergedHeaders = {
            ...DEFAULT_HEADERS,
            ...extraHeaders
        };

        if (req.headers.range) {
            mergedHeaders.Range = req.headers.range;
        }

        const response = await axios({
            method: "get",
            url: upstreamUrl,
            headers: mergedHeaders,
            responseType: "stream",
            timeout: 30000,
            maxRedirects: 10,
            validateStatus: false
        });

        res.status(response.status);

        if (response.headers["content-type"]) {
            res.setHeader("Content-Type", response.headers["content-type"]);
        }

        if (response.headers["content-length"]) {
            res.setHeader("Content-Length", response.headers["content-length"]);
        }

        if (response.headers["content-range"]) {
            res.setHeader("Content-Range", response.headers["content-range"]);
        }

        if (response.headers["accept-ranges"]) {
            res.setHeader("Accept-Ranges", response.headers["accept-ranges"]);
        }

        response.data.pipe(res);
    } catch (err) {
        res.status(502).send(`Proxy Error: ${err.message}`);
    }
});

app.listen(PORT, () => {
    console.log(`Proxy active on port ${PORT}`);
});
