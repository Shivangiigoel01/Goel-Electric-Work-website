function gewImgFallback(img, label, kind){
        if(img.dataset.fb) return;
        img.dataset.fb = "1";
        var svg;
        if(kind === "logo"){
            svg = "<svg xmlns='http://www.w3.org/2000/svg' width='300' height='120'>" +
                "<rect width='100%' height='100%' fill='#eef2f9'/>" +
                "<text x='50%' y='54%' font-family='Space Grotesk,sans-serif' font-size='20' font-weight='700' fill='#132248' text-anchor='middle' dominant-baseline='middle'>" + label + "</text>" +
                "</svg>";
        } else {
            svg = "<svg xmlns='http://www.w3.org/2000/svg' width='640' height='480'>" +
                "<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>" +
                "<stop offset='0%' stop-color='#1c5fd1'/><stop offset='100%' stop-color='#f5a623'/>" +
                "</linearGradient></defs>" +
                "<rect width='100%' height='100%' fill='url(#g)'/>" +
                "<text x='50%' y='46%' font-family='Space Grotesk,sans-serif' font-size='24' font-weight='700' fill='#ffffff' text-anchor='middle'>" + label + "</text>" +
                "<text x='50%' y='58%' font-family='Inter,sans-serif' font-size='14' fill='#f7f9fc' text-anchor='middle' opacity='0.9'>Photo upload pending</text>" +
                "</svg>";
        }
        img.src = "data:image/svg+xml;utf8," + encodeURIComponent(svg);
        img.style.objectFit = "cover";
    }

