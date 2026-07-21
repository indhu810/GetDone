import React, { useEffect, useRef } from "react";

export default function AnimatedLoginHero() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const width = canvas.width = canvas.offsetWidth;
    const height = canvas.height = canvas.offsetHeight;

    let animationId;
    let time = 0;

    // Particle system for floating shapes
    const particles = [];

    class Particle {
      constructor() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.size = Math.random() * 60 + 20;
        this.speedX = (Math.random() - 0.5) * 0.5;
        this.speedY = (Math.random() - 0.5) * 0.5;
        this.rotation = Math.random() * Math.PI * 2;
        this.rotationSpeed = (Math.random() - 0.5) * 0.02;
        this.type = Math.floor(Math.random() * 4); // 0: circle, 1: square, 2: rounded rect, 3: diamond
        this.opacity = Math.random() * 0.3 + 0.1;
      }

      update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.rotation += this.rotationSpeed;

        // Bounce off edges
        if (this.x - this.size / 2 < 0 || this.x + this.size / 2 > width) {
          this.speedX *= -1;
        }
        if (this.y - this.size / 2 < 0 || this.y + this.size / 2 > height) {
          this.speedY *= -1;
        }

        this.x = Math.max(this.size / 2, Math.min(width - this.size / 2, this.x));
        this.y = Math.max(this.size / 2, Math.min(height - this.size / 2, this.y));
      }

      draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.opacity;
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);

        const s = this.size;
        const stroke = 2;

        ctx.strokeStyle = "rgba(147, 197, 253, 0.6)";
        ctx.lineWidth = stroke;
        ctx.fillStyle = "transparent";

        switch (this.type) {
          case 0: // Circle
            ctx.beginPath();
            ctx.arc(0, 0, s / 2, 0, Math.PI * 2);
            ctx.stroke();
            break;
          case 1: // Square
            ctx.strokeRect(-s / 2, -s / 2, s, s);
            break;
          case 2: // Rounded rectangle
            this.roundRect(ctx, -s / 2, -s / 2, s, s, 8);
            ctx.stroke();
            break;
          case 3: // Diamond
            ctx.beginPath();
            ctx.moveTo(0, -s / 2);
            ctx.lineTo(s / 2, 0);
            ctx.lineTo(0, s / 2);
            ctx.lineTo(-s / 2, 0);
            ctx.closePath();
            ctx.stroke();
            break;
        }

        ctx.restore();
      }

      roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
      }
    }

    // Initialize particles
    for (let i = 0; i < 12; i++) {
      particles.push(new Particle());
    }

    // Network nodes
    const nodes = [
      { x: 0.2, y: 0.15 },
      { x: 0.35, y: 0.25 },
      { x: 0.5, y: 0.1 },
      { x: 0.65, y: 0.2 },
      { x: 0.75, y: 0.35 },
    ];

    const drawGShape = (ctx, centerX, centerY, size, rotation) => {
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(rotation);

      ctx.strokeStyle = "rgba(191, 219, 254, 0.5)";
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const r = size / 2;

      // Draw G shape
      ctx.beginPath();
      // Outer arc
      ctx.arc(0, 0, r, Math.PI / 4, Math.PI * 1.75, false);
      ctx.stroke();

      // Inner line
      ctx.beginPath();
      ctx.moveTo(r * Math.cos(Math.PI / 4), r * Math.sin(Math.PI / 4));
      ctx.lineTo(r * 0.6 * Math.cos(Math.PI / 4), r * 0.6 * Math.sin(Math.PI / 4));
      ctx.stroke();

      // Horizontal line
      ctx.beginPath();
      ctx.moveTo(r * 0.6 * Math.cos(Math.PI / 4), r * 0.6 * Math.sin(Math.PI / 4));
      ctx.lineTo(0, r * 0.6 * Math.sin(Math.PI / 4));
      ctx.stroke();

      ctx.restore();
    };

    const animate = () => {
      time += 0.005;

      // Clear canvas with gradient
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, "#001F4D");
      gradient.addColorStop(0.5, "#0A2B5E");
      gradient.addColorStop(1, "#1A3A70");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      // Draw animated circles (background elements)
      ctx.fillStyle = "rgba(30, 58, 138, 0.3)";
      const circle1Y = Math.sin(time * 0.3) * 100;
      ctx.beginPath();
      ctx.arc(width * 0.2, height * 0.3 + circle1Y, 250, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(20, 40, 100, 0.25)";
      const circle2X = Math.cos(time * 0.25) * 80;
      ctx.beginPath();
      ctx.arc(width * 0.8 + circle2X, height * 0.7, 300, 0, Math.PI * 2);
      ctx.fill();

      // Update and draw particles
      particles.forEach((particle) => {
        particle.update();
        particle.draw(ctx);
      });

      // Draw network connections
      ctx.strokeStyle = "rgba(147, 197, 253, 0.3)";
      ctx.lineWidth = 1;

      for (let i = 0; i < nodes.length; i++) {
        const node1 = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const node2 = nodes[j];
          ctx.beginPath();
          ctx.moveTo(node1.x * width, node1.y * height);
          ctx.lineTo(node2.x * width, node2.y * height);
          ctx.stroke();
        }
      }

      // Draw network nodes (dots)
      nodes.forEach((node, idx) => {
        const pulse = Math.sin(time * 2 + idx) * 2 + 4;
        ctx.fillStyle = "rgba(191, 219, 254, 0.6)";
        ctx.beginPath();
        ctx.arc(node.x * width, node.y * height, pulse, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw animated G shape (GetDone)
      const gX = width * 0.15;
      const gY = height * 0.5;
      const gSize = 150;
      const gRotation = time * 0.3;

      drawGShape(ctx, gX, gY, gSize, gRotation);

      // Draw large geometric shapes
      ctx.strokeStyle = "rgba(100, 150, 220, 0.25)";
      ctx.lineWidth = 3;

      // Rotating square
      ctx.save();
      ctx.translate(width * 0.75, height * 0.5);
      ctx.rotate(time * 0.4);
      ctx.strokeRect(-40, -40, 80, 80);
      ctx.restore();

      // Rotating diamond
      ctx.save();
      ctx.translate(width * 0.85, height * 0.25);
      ctx.rotate(time * -0.3);
      ctx.beginPath();
      ctx.moveTo(0, -50);
      ctx.lineTo(50, 0);
      ctx.lineTo(0, 50);
      ctx.lineTo(-50, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Small floating dots
      for (let i = 0; i < 15; i++) {
        const dotX = Math.sin(time * 0.5 + i) * (width * 0.3) + width * 0.5;
        const dotY = Math.cos(time * 0.3 + i * 0.5) * (height * 0.3) + height * 0.5;
        ctx.fillStyle = `rgba(191, 219, 254, ${0.3 + Math.sin(time + i) * 0.2})`;
        ctx.beginPath();
        ctx.arc(dotX, dotY, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      animationId = requestAnimationFrame(animate);
    };

    animate();

    return () => cancelAnimationFrame(animationId);
  }, []);

  return (
    <div className="relative hidden md:flex w-1/2 h-screen bg-gradient-to-br from-blue-900 via-indigo-900 to-blue-800 overflow-hidden items-center justify-center">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
      />

      {/* Text Overlay */}
      <div className="relative z-10 text-white text-center px-8 max-w-md">
        <h1 className="text-4xl font-bold">
          Get Done
        </h1>

<p className="text-blue-100 mt-3">
  Connect with trusted workers and employers.
</p>
      </div>
    </div>
  );
}
