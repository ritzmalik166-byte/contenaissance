import { videoSrc } from './video-assets';

export const site = {
  name: 'Contenaissance',
  tagline: 'Ritz GenAI Storytelling Studios',
  email: 'info@ritzmediaworld.com',
  phone: '+91-9220516777',
  phoneHref: 'tel:+919220516777',
  address:
    '7th Floor, Tower A2, Corporate Park, Plot No. 7A/1, Sector 142, Noida, Uttar Pradesh 201305',
  social: {
    facebook: 'https://www.facebook.com/people/Contenaissance/61579738437856/',
    instagram: 'https://www.instagram.com/contenaissance/',
    linkedin: 'https://www.linkedin.com/company/contenaissance/',
    twitter: 'https://x.com/contenaissance',
    youtube: 'https://www.youtube.com/@Contenaissance',
  },
};

export const nav = [
  { label: 'Home', href: '/' },
  { label: 'Services', href: '/services' },
  { label: 'Blog', href: '/blog' },
  { label: 'Portfolio', href: '/portfolio' },
  // { label: 'Story', href: '/#about' },
];

export const v = (name) => ({
  name,
  src: videoSrc(name),
  preview: videoSrc(name),
  poster: `/posters/${name}.webp`,
});

export const stages = [
  {
    id: 'S1',
    label: 'Stage 01 · Booster',
    title: 'AI Brand Films',
    icon: 'camera',
    body: 'Discover how to turn your brand story into a cinematic experience via AI-driven 3D technology. We use generative AI to make brand films with dynamic live action in a synthetic environment that boosts your brand and captures imagination!',
  },
  {
    id: 'S2',
    label: 'Stage 02',
    title: 'Digital-First Content',
    icon: 'play',
    body: 'Create high-performing AI-generated content for social media, advertising, reels, digital campaigns, branded storytelling, audience engagement, and multi-platform brand experiences across modern digital ecosystems.',
  },
  {
    id: 'S3',
    label: 'Stage 03',
    title: 'AI-Powered Campaigns',
    icon: 'target',
    body: 'Enhance marketing campaigns with AI-driven creative strategy, automated content production, audience targeting, and performance-focused digital advertising.',
  },
  {
    id: 'S4',
    label: 'Stage 04',
    title: 'Visual Identity Systems',
    icon: 'star',
    body: "Create your brand's AI-driven visual identity system. We design brand frameworks that are memorable and scalable and apply the necessary look and feel to brand touchpoints in an AI-enabled world.",
  },
  {
    id: 'S5',
    label: 'STAGE 05',
    title: 'AI Creative Services',
    body: "Your homepage already describes AI Creative Services as AI-powered solutions across campaigns, content, branding, and digital experiences, so this page should expand that proposition rather than repeat the four individual service pages",
    icon: 'layers',
  },
  {
    id: 'S6',
    label: 'STAGE 06',
    title: 'Digital Marketing Services',
    body: "At Contenaissance, we combine digital strategy, SEO, content, social media, paid advertising, performance marketing, and data-driven insights to build digital marketing programs that help brands attract the right audience and turn attention into meaningful business results.",
    icon: 'sparkles',
  },
];

export const capabilities = ['AI Filmmaking', 'Brand Worlds', 'Campaigns', 'Digital Experiences'];

export const formats = [
  { title: 'Brand Films', sub: 'Cinematic storytelling', video: v('01') },
  { title: 'Commercials', sub: 'Ad campaigns that convert', video: v('03') },
  { title: 'Social Content', sub: 'Viral-worthy reels', video: v('09') },
  { title: 'Music Videos', sub: 'Visual rhythms', video: v('12') },
  { title: 'Documentary', sub: 'Stories that matter', video: v('10') },
];

export const archive = [
  {
    title: 'Brand Films',
    tag: 'Motion / AI',
    video: v('04'),
    size: 'tall',
    ratio: '16 / 9',
  },
  {
    title: 'AI Video Commercials',
    tag: 'Motion / AI',
    video: v('07'),
    size: 'short',
    ratio: '16 / 9',
  },
  {
    title: 'Music Videos',
    tag: 'Archive / Sound',
    video: v('08'),
    size: 'short',
    ratio: '16 / 9',
  },
  // {
  //   title: 'Social Reels',
  //   tag: 'Motion / AI',
  //   video: v('auto'),
  //   size: 'tall',
  //   ratio: '9 / 16',
  // },
  {
    title: 'Cinematic Brand Films',
    tag: 'Motion / AI',
    video: v('02'),
    size: 'tall',
    ratio: '16 / 9',
  },
];

export const webExperiences = [
  { title: '3D Website Experience', sub: 'Immersive hero motion', video: v('3d-website-experience') },
  { title: 'Interactive Product Flow', sub: 'Scroll-driven visuals', video: v('interactive-product-flow') },
  { title: 'Cinematic Landing Page', sub: 'Premium web storytelling', video: v('cinematic-landing-page') },
  { title: 'WebGL Interface', sub: 'Depth-rich interaction', video: v('webgl-interface') },
  { title: 'Motion Website Reel', sub: 'Animated brand systems', video: v('motion-website-reel') },
  { title: 'Next Gen Stories', sub: 'AI × 3D × CGI', video: v('next-gen-stories') },
  { title: 'AI Visual Showcase', sub: 'Reel-ready web content', video: v('ai-visual-showcase') },
];

export const testimonials = [
  {
    quote:
      'Fast, creative, and incredibly consistent their AI content workflow completely changed how we scale campaigns.',
    company: 'Fairfox IT Infra',
    role: 'Marketing Head',
  },
  {
    quote:
      'The quality felt premium from day one. Their AI-powered creatives gave our brand a much stronger digital identity.',
    company: 'Eldeco Group',
    role: 'Managing Director',
  },
  {
    quote:
      'What impressed us most was how quickly they turned ideas into high-performing digital campaigns.',
    company: 'Madhusudhan Ghee',
    role: 'Managing Director',
  },
  {
    quote:
      'Their AI-driven approach helped us create engaging content for social media, ads, and brand launches effortlessly.',
    company: 'Escorts Tractor',
    role: 'Chief Communication Officer',
  },
  {
    quote:
      'The team understood both creativity and performance marketing, which made every campaign more effective.',
    company: 'Saya Group',
    role: 'Director',
  },
];

export const aiTools = ['chatgpt', 'claude', 'gemini', 'copilot', 'grok', 'pika', "perplexity", "deepSeek", "elevenlabs", "kling-ai", "meta-ai", "midjourney", "runway", "suno"];

export const services = [
  {
    kicker: 'AI Brand Films',
    title: 'Generative AI Storytelling',
    video: v('12'),
    paragraphs: [
      "Find out how 3D technology powered by AI can change the story of your brand into the cinema. Our group employs the use of generative AI to produce amazing brand videos that mesh live-action with virtual environments to ensure a built-up visual experience. Our brand films powered by AI enhance your company's story engaging viewers with captivating visuals and creative narrative.",
      'Through our AI brand films, the audience can become emotionally attached to your brand and be more aware of it. We combine the latest AI technology with traditional storytelling to create a brand film that is better than the competition. A unique audiovisual and interactive experience leaves a lasting impression and significantly enhances your brand value.',
      "AI brand films are the marketing of the future whether you need a corporate presentation, a digital ad, or something for social media. With our creative approach, we'll ensure that your brand stands apart from the competition and is an experience to remember. AI filmmaking tells the story of your brand in the most futuristic and attention-grabbing way possible.",
    ],
  },
  {
    kicker: 'Digital-First Content',
    title: 'AI-Powered Creativity for Next-Level Digital Experiences',
    video: v('cinematic-landing-page'),
    paragraphs: [
      'In today’s digital-first world, audiences consume content faster than ever, making high-quality AI-generated content and digital storytelling essential for modern brands. Using advanced AI-powered creative services, we create engaging visual content, social media creatives, website content, digital campaigns, branded visuals, and performance-driven marketing assets that instantly connect with your audience across every platform.',
      'From social media marketing and AI-powered advertising campaigns to website visuals, e-commerce creatives, and mobile-first digital experiences, our AI creative studio develops platform-specific content tailored to audience behavior, engagement trends, and brand identity. Every visual and campaign is strategically designed to improve audience engagement, brand visibility, and digital performance.',
      "Using AI content optimization, creative automation, and audience analytics, we continuously refine campaigns for maximum reach, engagement, and conversion rates. Whether you're launching a product, building brand awareness, scaling an e-commerce business, or running a digital marketing campaign, our AI-powered content solutions deliver impactful experiences across modern digital platforms.",
    ],
  },
  {
    kicker: 'AI Powered Campaigns',
    title: 'Market Analysis & Optimization',
    video: v('interactive-product-flow'),
    paragraphs: [
      'Make full use of the potential of your AI-powered marketing campaigns to drive better results, improve audience engagement, and increase profits. We use advanced AI marketing technology and data-driven marketing strategies to help brands reach their target audience with maximum precision and performance. By analyzing user behavior, campaign performance, and audience insights, we ensure your advertising budget is optimized for the highest possible ROI.',
      'Our AI-powered campaign management enhances every aspect of modern digital marketing. Using predictive analytics, performance marketing, and AI audience targeting, we analyze large-scale data to optimize campaigns across multiple digital platforms. This intelligent approach helps improve conversion rates, strengthen brand visibility, and maximize returns on ad spend.',
      'Integrating AI-driven marketing solutions into your campaigns allows businesses to scale faster and adapt to changing market trends and consumer behavior. From social media marketing and AI advertising campaigns to email marketing, digital branding, and performance-driven content strategies, our AI-powered services are designed to deliver measurable, result-oriented growth across every digital channel.',
    ],
  },
  {
    kicker: 'Visual Identity System',
    title: 'UI/UX Design & Interactive Assets',
    video: v('3d-website'),
    paragraphs: [
      'Coin a powerful AI-driven visual identity system which can precisely and strategically define your brand and its behavior in the long-term. We develop scalable branding frameworks to ensure visual consistency at all touchpoints, including the digital world, print and social media, packaging, advertising, and experiences. Each element is made so that its message is recognisable, strengthened by the brand identity selected that will operate firmly on the market.',
      "We will establish the suitable visual language, brand aesthetic, and intelligent design systems within today's AI-enabled ecosystem, in keeping with your organizational values, industry practices, and competitive landscape. All the elements, from detailed brand guidelines and visual governance frameworks to logo architecture, colour psychology, typography systems and iconography, is created to ensure consistency and adaptability as your brand evolves.",
      'We offer comprehensive visual identity solutions including logotypes, colour palettes, typographic hierarchies, digital assets, UI/UX components, packaging imagery, brand collateral, motion graphics and interactive design systems. We provide long-term brand value, connection, and recall by creating a pleasing identity through effective design that speaks to your audience and differentiates you in a crowded online and offline marketplace.',
    ],
  },
  {
    kicker: 'AI-Powered Creative Services',
    title: 'Performance Optimization with AI Analytics',
    video: v('04'),
    paragraphs: [
      'As a leading creative agency, Contenaissance helps businesses build a powerful digital presence through innovative content creation, AI-powered creativity, and performance-driven digital experiences. We create engaging social media creatives, website visuals, digital campaigns, branded content, and marketing assets that connect brands with their target audiences.',
      "Our creative solutions combine strategic thinking, modern design, and advanced AI technology to deliver impactful results. Whether you are looking for a creative agency in Delhi to strengthen your brand identity or professional creative services in Delhi to enhance marketing efforts, we develop customized solutions aligned with your business goals.",
      'From AI-powered advertisements and social media campaigns to e-commerce creatives and website visuals, we deliver engaging digital experiences. Businesses seeking creative services in Noida can benefit from our expertise in digital storytelling and visual communication.',
      'As a growing creative agency in Noida, Contenaissance combines creativity, AI technology, and audience analytics to improve brand visibility, engagement, conversions, and long-term digital growth.',
    ],
  },
  {
    kicker: 'AI-Driven Digital Marketing & Performance Growth',
    title: 'Digital Marketing Solutions',
    video: v('09'),
    paragraphs: [
      "Build a powerful digital presence with intelligent, data-driven digital marketing strategies designed to increase brand visibility, attract the right audience, and drive measurable business growth. We develop integrated marketing solutions that connect your brand with potential customers across search engines, social media platforms, digital advertising channels, and emerging online ecosystems. Every campaign is strategically designed to strengthen your market position, generate qualified leads, and create meaningful customer engagement.",
      "We combine advanced AI-powered marketing technologies, audience insights, and performance analytics to develop strategies aligned with your business objectives, industry trends, and competitive landscape. From search engine optimization (SEO) and social media marketing to paid advertising, content marketing, and conversion rate optimization, every activity is carefully planned to maximize reach, improve engagement, and deliver sustainable results.",
      "Our comprehensive digital marketing services include SEO, Google Ads, social media advertising, social media management, content marketing, email marketing, influencer marketing, lead generation, website optimization, and marketing automation. By integrating creativity, technology, and performance-driven strategies, we help businesses build stronger digital connections, improve customer acquisition, and achieve long-term growth in an increasingly competitive digital marketplace."
    ],
  },
];

export const stats = [
  { value: 100, suffix: '+', label: 'Satisfied Clients' },
  { value: 500, suffix: '+', label: 'Projects Delivered' },
];
