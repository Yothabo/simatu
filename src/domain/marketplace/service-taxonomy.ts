export type ServiceTaxonomyCategory = {
  id: string;
  image: string;
  imageJxl?: string;
  alt: string;
  category: string;
  title: string;
  objectPosition?: string;
  destinationPath?: string;
  position?: { row: number; column: number };
  shape?: { rows: number; columns: number };
  destination?: { kind: 'category' | 'subcategory'; categorySlug: string; subcategorySlug?: string };
};

export type DiscoverySubcategory = {
  id: string;
  title: string;
  image: string;
  imageJxl?: string;
  alt: string;
  description: string;
  terms: string[];
};

export const DISCOVERY_MARKETS: ServiceTaxonomyCategory[] = [
  {
    "id": "beauty-grooming",
    "image": "https://images.unsplash.com/photo-1600948836101-f9ffda59d250?auto=format&fit=crop&w=900&q=85",
    "alt": "Beauty & Grooming",
    "category": "Beauty & Grooming",
    "title": "Personal grooming, beauty treatments and wellness services."
  },
  {
    "id": "home-property",
    "image": "https://images.unsplash.com/photo-1621905251918-48416bd8575a?auto=format&fit=crop&w=900&q=85",
    "alt": "Home & Property",
    "category": "Home & Property",
    "title": "Repairs, maintenance, property care and home improvement services."
  },
  {
    "id": "technology-digital",
    "image": "https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=900&q=85",
    "alt": "Technology & Digital",
    "category": "Technology & Digital",
    "title": "Technology, software, web, IT and digital expertise."
  },
  {
    "id": "african-traditional",
    "image": "https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=900&q=85",
    "alt": "African & Traditional",
    "category": "African & Traditional",
    "title": "Commissioned traditional making, cultural craft and heritage services."
  },
  {
    "id": "fashion-textile-services",
    "image": "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85",
    "alt": "Fashion & Textile Services",
    "category": "Fashion & Textile Services",
    "title": "Commissioned tailoring, garment construction, alterations and textile work."
  },
  {
    "id": "automotive",
    "image": "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=85",
    "alt": "Automotive",
    "category": "Automotive",
    "title": "Vehicle maintenance, repair, recovery and detailing services."
  },
  {
    "id": "events-entertainment",
    "image": "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=85",
    "alt": "Events & Entertainment",
    "category": "Events & Entertainment",
    "title": "Planning, coordination, technical and performance services."
  },
  {
    "id": "food-catering",
    "image": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=85",
    "alt": "Food & Catering",
    "category": "Food & Catering",
    "title": "Prepared food and event catering as provider-delivered services."
  },
  {
    "id": "education-skills",
    "image": "https://images.unsplash.com/photo-1529390079861-591de354faf5?auto=format&fit=crop&w=900&q=85",
    "alt": "Education & Skills",
    "category": "Education & Skills",
    "title": "Tutoring, lessons, coaching, training and mentorship."
  },
  {
    "id": "health-wellness",
    "image": "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=85",
    "alt": "Health & Wellness",
    "category": "Health & Wellness",
    "title": "Wellness and regulated health services subject to eligibility checks."
  },
  {
    "id": "professional-business",
    "image": "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=85",
    "alt": "Professional & Business",
    "category": "Professional & Business",
    "title": "Professional, financial, legal and operational business services."
  },
  {
    "id": "transport-moving",
    "image": "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=900&q=85",
    "alt": "Transport & Moving",
    "category": "Transport & Moving",
    "title": "Passenger transport, delivery, moving and relocation services."
  },
  {
    "id": "kids-family",
    "image": "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=85",
    "alt": "Kids & Family",
    "category": "Kids & Family",
    "title": "Childcare, family assistance and non-clinical support services."
  },
  {
    "id": "pets-animal-care",
    "image": "https://images.unsplash.com/photo-1551717743-49959800b1f6?auto=format&fit=crop&w=900&q=85",
    "alt": "Pets & Animal Care",
    "category": "Pets & Animal Care",
    "title": "Animal care, grooming, training and veterinary services where licensed."
  },
  {
    "id": "creative-media",
    "image": "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=85",
    "alt": "Creative & Media",
    "category": "Creative & Media",
    "title": "Creative production, design, photography, media and writing services."
  },
  {
    "id": "cleaning-hygiene",
    "image": "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85",
    "alt": "Cleaning & Hygiene",
    "category": "Cleaning & Hygiene",
    "title": "Residential, commercial, specialist cleaning and hygiene services."
  },
  {
    "id": "agriculture-outdoor",
    "image": "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=85",
    "alt": "Agriculture & Outdoor",
    "category": "Agriculture & Outdoor",
    "title": "Gardening, landscaping, farm and outdoor maintenance services."
  },
  {
    "id": "lifestyle-personal-assistance",
    "image": "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85",
    "alt": "Lifestyle & Personal Assistance",
    "category": "Lifestyle & Personal Assistance",
    "title": "Personal assistance, household support and concierge services."
  }
];

export const DISCOVERY_SUBCATEGORIES: Record<string, DiscoverySubcategory[]> = {
  "beauty-grooming": [
    {
      "id": "hair-styling-and-treatment",
      "title": "Hair Styling And Treatment",
      "image": "https://picsum.photos/seed/simatu-beauty-grooming-hair-styling-and-treatment/900/900",
      "alt": "Hair Styling And Treatment",
      "description": "Hair Styling And Treatment services from independent providers.",
      "terms": [
        "hair styling and treatment",
        "hair styling and treatment"
      ]
    },
    {
      "id": "barbering",
      "title": "Barbering",
      "image": "https://picsum.photos/seed/simatu-beauty-grooming-barbering/900/900",
      "alt": "Barbering",
      "description": "Barbering services from independent providers.",
      "terms": [
        "barbering",
        "barbering"
      ]
    },
    {
      "id": "braiding-and-protective-styles",
      "title": "Braiding And Protective Styles",
      "image": "https://picsum.photos/seed/simatu-beauty-grooming-braiding-and-protective-styles/900/900",
      "alt": "Braiding And Protective Styles",
      "description": "Braiding And Protective Styles services from independent providers.",
      "terms": [
        "braiding and protective styles",
        "braiding and protective styles"
      ]
    },
    {
      "id": "nails-and-nail-art",
      "title": "Nails And Nail Art",
      "image": "https://picsum.photos/seed/simatu-beauty-grooming-nails-and-nail-art/900/900",
      "alt": "Nails And Nail Art",
      "description": "Nails And Nail Art services from independent providers.",
      "terms": [
        "nails and nail art",
        "nails and nail art"
      ]
    },
    {
      "id": "makeup",
      "title": "Makeup",
      "image": "https://picsum.photos/seed/simatu-beauty-grooming-makeup/900/900",
      "alt": "Makeup",
      "description": "Makeup services from independent providers.",
      "terms": [
        "makeup",
        "makeup"
      ]
    },
    {
      "id": "skincare-treatments",
      "title": "Skincare Treatments",
      "image": "https://picsum.photos/seed/simatu-beauty-grooming-skincare-treatments/900/900",
      "alt": "Skincare Treatments",
      "description": "Skincare Treatments services from independent providers.",
      "terms": [
        "skincare treatments",
        "skincare treatments"
      ]
    },
    {
      "id": "lashes-and-brows",
      "title": "Lashes And Brows",
      "image": "https://picsum.photos/seed/simatu-beauty-grooming-lashes-and-brows/900/900",
      "alt": "Lashes And Brows",
      "description": "Lashes And Brows services from independent providers.",
      "terms": [
        "lashes and brows",
        "lashes and brows"
      ]
    },
    {
      "id": "waxing-and-grooming",
      "title": "Waxing And Grooming",
      "image": "https://picsum.photos/seed/simatu-beauty-grooming-waxing-and-grooming/900/900",
      "alt": "Waxing And Grooming",
      "description": "Waxing And Grooming services from independent providers.",
      "terms": [
        "waxing and grooming",
        "waxing and grooming"
      ]
    },
    {
      "id": "massage-and-beauty-therapy",
      "title": "Massage And Beauty Therapy",
      "image": "https://picsum.photos/seed/simatu-beauty-grooming-massage-and-beauty-therapy/900/900",
      "alt": "Massage And Beauty Therapy",
      "description": "Massage And Beauty Therapy services from independent providers.",
      "terms": [
        "massage and beauty therapy",
        "massage and beauty therapy"
      ]
    }
  ],
  "home-property": [
    {
      "id": "plumbing",
      "title": "Plumbing",
      "image": "https://picsum.photos/seed/simatu-home-property-plumbing/900/900",
      "alt": "Plumbing",
      "description": "Plumbing services from independent providers.",
      "terms": [
        "plumbing",
        "plumbing"
      ]
    },
    {
      "id": "electrical",
      "title": "Electrical",
      "image": "https://picsum.photos/seed/simatu-home-property-electrical/900/900",
      "alt": "Electrical",
      "description": "Electrical services from independent providers.",
      "terms": [
        "electrical",
        "electrical"
      ]
    },
    {
      "id": "handyman-callouts",
      "title": "Handyman Callouts",
      "image": "https://picsum.photos/seed/simatu-home-property-handyman-callouts/900/900",
      "alt": "Handyman Callouts",
      "description": "Handyman Callouts services from independent providers.",
      "terms": [
        "handyman callouts",
        "handyman callouts"
      ]
    },
    {
      "id": "carpentry-and-joinery",
      "title": "Carpentry And Joinery",
      "image": "https://picsum.photos/seed/simatu-home-property-carpentry-and-joinery/900/900",
      "alt": "Carpentry And Joinery",
      "description": "Carpentry And Joinery services from independent providers.",
      "terms": [
        "carpentry and joinery",
        "carpentry and joinery"
      ]
    },
    {
      "id": "painting",
      "title": "Painting",
      "image": "https://picsum.photos/seed/simatu-home-property-painting/900/900",
      "alt": "Painting",
      "description": "Painting services from independent providers.",
      "terms": [
        "painting",
        "painting"
      ]
    },
    {
      "id": "roofing-and-waterproofing",
      "title": "Roofing And Waterproofing",
      "image": "https://picsum.photos/seed/simatu-home-property-roofing-and-waterproofing/900/900",
      "alt": "Roofing And Waterproofing",
      "description": "Roofing And Waterproofing services from independent providers.",
      "terms": [
        "roofing and waterproofing",
        "roofing and waterproofing"
      ]
    },
    {
      "id": "appliance-repair",
      "title": "Appliance Repair",
      "image": "https://picsum.photos/seed/simatu-home-property-appliance-repair/900/900",
      "alt": "Appliance Repair",
      "description": "Appliance Repair services from independent providers.",
      "terms": [
        "appliance repair",
        "appliance repair"
      ]
    },
    {
      "id": "furniture-assembly",
      "title": "Furniture Assembly",
      "image": "https://picsum.photos/seed/simatu-home-property-furniture-assembly/900/900",
      "alt": "Furniture Assembly",
      "description": "Furniture Assembly services from independent providers.",
      "terms": [
        "furniture assembly",
        "furniture assembly"
      ]
    },
    {
      "id": "interior-design",
      "title": "Interior Design",
      "image": "https://picsum.photos/seed/simatu-home-property-interior-design/900/900",
      "alt": "Interior Design",
      "description": "Interior Design services from independent providers.",
      "terms": [
        "interior design",
        "interior design"
      ]
    },
    {
      "id": "property-maintenance",
      "title": "Property Maintenance",
      "image": "https://picsum.photos/seed/simatu-home-property-property-maintenance/900/900",
      "alt": "Property Maintenance",
      "description": "Property Maintenance services from independent providers.",
      "terms": [
        "property maintenance",
        "property maintenance"
      ]
    },
    {
      "id": "pest-control",
      "title": "Pest Control",
      "image": "https://picsum.photos/seed/simatu-home-property-pest-control/900/900",
      "alt": "Pest Control",
      "description": "Pest Control services from independent providers.",
      "terms": [
        "pest control",
        "pest control"
      ]
    },
    {
      "id": "bricklaying-and-blockwork",
      "title": "Bricklaying And Blockwork",
      "image": "https://picsum.photos/seed/simatu-home-property-bricklaying-and-blockwork/900/900",
      "alt": "Bricklaying And Blockwork",
      "description": "Bricklaying, blockwork, masonry walls, boundary walls and structural wall construction.",
      "terms": [
        "bricklaying and blockwork",
        "bricklaying",
        "bricklayer",
        "block laying",
        "blockwork",
        "masonry",
        "boundary wall",
        "garden wall"
      ]
    },
    {
      "id": "internal-wall-construction",
      "title": "Internal Wall Construction",
      "image": "https://picsum.photos/seed/simatu-home-property-internal-wall-construction/900/900",
      "alt": "Internal Wall Construction",
      "description": "Construction and alteration of internal masonry walls, room divisions and non-structural partitions.",
      "terms": [
        "internal wall construction",
        "internal wall",
        "wall construction",
        "partition wall",
        "room division",
        "masonry wall"
      ]
    },
    {
      "id": "drywall-and-partitioning",
      "title": "Drywall And Partitioning",
      "image": "https://picsum.photos/seed/simatu-home-property-drywall-and-partitioning/900/900",
      "alt": "Drywall And Partitioning",
      "description": "Drywall, gypsum-board, stud-wall and suspended partition installation, alteration and repair.",
      "terms": [
        "drywall and partitioning",
        "drywall",
        "dry wall",
        "drywalling",
        "partitioning",
        "gypsum board",
        "plasterboard",
        "stud wall",
        "ceiling partition"
      ]
    },
    {
      "id": "plastering-and-skimming",
      "title": "Plastering And Skimming",
      "image": "https://picsum.photos/seed/simatu-home-property-plastering-and-skimming/900/900",
      "alt": "Plastering And Skimming",
      "description": "Interior and exterior plastering, wall rendering, skimming and surface preparation.",
      "terms": [
        "plastering and skimming",
        "plasterer",
        "plastering",
        "skimming",
        "rendering",
        "wall plaster"
      ]
    },
    {
      "id": "tiling-and-regrouting",
      "title": "Tiling And Regrouting",
      "image": "https://picsum.photos/seed/simatu-home-property-tiling-and-regrouting/900/900",
      "alt": "Tiling And Regrouting",
      "description": "Floor, wall, bathroom, shower, kitchen and outdoor tiling, tile replacement and grouting repairs.",
      "terms": [
        "tiling and regrouting",
        "tiling",
        "tiler",
        "tile installation",
        "floor tiles",
        "wall tiles",
        "bathroom tiles",
        "shower tiles",
        "regrouting",
        "grouting",
        "splashback"
      ]
    },
    {
      "id": "screeding-and-floor-levelling",
      "title": "Screeding And Floor Levelling",
      "image": "https://picsum.photos/seed/simatu-home-property-screeding-and-floor-levelling/900/900",
      "alt": "Screeding And Floor Levelling",
      "description": "Cement screeding, floor preparation, self-levelling compounds and substrate correction.",
      "terms": [
        "screeding and floor levelling",
        "screeding",
        "floor screed",
        "floor levelling",
        "self levelling",
        "leveling compound"
      ]
    },
    {
      "id": "flooring-installation-and-repair",
      "title": "Flooring Installation And Repair",
      "image": "https://picsum.photos/seed/simatu-home-property-flooring-installation-and-repair/900/900",
      "alt": "Flooring Installation And Repair",
      "description": "Installation and repair of laminate, vinyl, hardwood, engineered wood, parquet and epoxy flooring.",
      "terms": [
        "flooring installation and repair",
        "flooring",
        "floor installer",
        "laminate flooring",
        "vinyl flooring",
        "wood flooring",
        "parquet",
        "epoxy floor",
        "floor repair"
      ]
    },
    {
      "id": "concrete-and-foundations",
      "title": "Concrete And Foundations",
      "image": "https://picsum.photos/seed/simatu-home-property-concrete-and-foundations/900/900",
      "alt": "Concrete And Foundations",
      "description": "Concrete work, foundations, slabs, formwork, reinforcement and small-scale concrete repairs.",
      "terms": [
        "concrete and foundations",
        "concrete",
        "concreting",
        "foundations",
        "foundation",
        "concrete slab",
        "slabs",
        "formwork",
        "reinforced concrete"
      ]
    },
    {
      "id": "building-renovations-and-extensions",
      "title": "Building Renovations And Extensions",
      "image": "https://picsum.photos/seed/simatu-home-property-building-renovations-and-extensions/900/900",
      "alt": "Building Renovations And Extensions",
      "description": "Residential and commercial building renovations, alterations, extensions and coordinated building work.",
      "terms": [
        "building renovations and extensions",
        "builder",
        "building contractor",
        "renovations",
        "home renovation",
        "house extension",
        "building extension",
        "alterations"
      ]
    },
    {
      "id": "demolition-and-rubble-removal",
      "title": "Demolition And Rubble Removal",
      "image": "https://picsum.photos/seed/simatu-home-property-demolition-and-rubble-removal/900/900",
      "alt": "Demolition And Rubble Removal",
      "description": "Controlled non-hazardous demolition, strip-outs, site clearing and construction rubble removal.",
      "terms": [
        "demolition and rubble removal",
        "demolition",
        "strip out",
        "rubble removal",
        "building waste",
        "site clearing"
      ]
    },
    {
      "id": "ceilings-and-insulation",
      "title": "Ceilings And Insulation",
      "image": "https://picsum.photos/seed/simatu-home-property-ceilings-and-insulation/900/900",
      "alt": "Ceilings And Insulation",
      "description": "Ceiling installation and repairs, bulkheads, cornices, roof-space insulation and thermal upgrades.",
      "terms": [
        "ceilings and insulation",
        "ceilings",
        "ceiling installer",
        "bulkhead",
        "cornice",
        "roof insulation",
        "thermal insulation"
      ]
    },
    {
      "id": "glazing-and-aluminium",
      "title": "Glazing And Aluminium",
      "image": "https://picsum.photos/seed/simatu-home-property-glazing-and-aluminium/900/900",
      "alt": "Glazing And Aluminium",
      "description": "Glass replacement, window and door glazing, aluminium frames, shopfronts and related repairs.",
      "terms": [
        "glazing and aluminium",
        "glazier",
        "glazing",
        "glass replacement",
        "aluminium windows",
        "aluminum windows",
        "aluminium doors",
        "shopfront"
      ]
    }
  ],
  "technology-digital": [
    {
      "id": "website-design",
      "title": "Website Design",
      "image": "https://picsum.photos/seed/simatu-technology-digital-website-design/900/900",
      "alt": "Website Design",
      "description": "Website Design services from independent providers.",
      "terms": [
        "website design",
        "website design"
      ]
    },
    {
      "id": "web-development",
      "title": "Web Development",
      "image": "https://picsum.photos/seed/simatu-technology-digital-web-development/900/900",
      "alt": "Web Development",
      "description": "Web Development services from independent providers.",
      "terms": [
        "web development",
        "web development"
      ]
    },
    {
      "id": "software-and-app-development",
      "title": "Software And App Development",
      "image": "https://picsum.photos/seed/simatu-technology-digital-software-and-app-development/900/900",
      "alt": "Software And App Development",
      "description": "Software And App Development services from independent providers.",
      "terms": [
        "software and app development",
        "software and app development"
      ]
    },
    {
      "id": "it-support",
      "title": "It Support",
      "image": "https://picsum.photos/seed/simatu-technology-digital-it-support/900/900",
      "alt": "It Support",
      "description": "It Support services from independent providers.",
      "terms": [
        "it support",
        "it support"
      ]
    },
    {
      "id": "computer-and-phone-repair",
      "title": "Computer And Phone Repair",
      "image": "https://picsum.photos/seed/simatu-technology-digital-computer-and-phone-repair/900/900",
      "alt": "Computer And Phone Repair",
      "description": "Computer And Phone Repair services from independent providers.",
      "terms": [
        "computer and phone repair",
        "computer and phone repair"
      ]
    },
    {
      "id": "networking-and-wi-fi",
      "title": "Networking And Wi Fi",
      "image": "https://picsum.photos/seed/simatu-technology-digital-networking-and-wi-fi/900/900",
      "alt": "Networking And Wi Fi",
      "description": "Networking And Wi Fi services from independent providers.",
      "terms": [
        "networking and wi fi",
        "networking and wi fi"
      ]
    },
    {
      "id": "cybersecurity",
      "title": "Cybersecurity",
      "image": "https://picsum.photos/seed/simatu-technology-digital-cybersecurity/900/900",
      "alt": "Cybersecurity",
      "description": "Cybersecurity services from independent providers.",
      "terms": [
        "cybersecurity",
        "cybersecurity"
      ]
    },
    {
      "id": "cloud-and-hosting-support",
      "title": "Cloud And Hosting Support",
      "image": "https://picsum.photos/seed/simatu-technology-digital-cloud-and-hosting-support/900/900",
      "alt": "Cloud And Hosting Support",
      "description": "Cloud And Hosting Support services from independent providers.",
      "terms": [
        "cloud and hosting support",
        "cloud and hosting support"
      ]
    },
    {
      "id": "data-and-automation",
      "title": "Data And Automation",
      "image": "https://picsum.photos/seed/simatu-technology-digital-data-and-automation/900/900",
      "alt": "Data And Automation",
      "description": "Data And Automation services from independent providers.",
      "terms": [
        "data and automation",
        "data and automation"
      ]
    },
    {
      "id": "digital-setup-and-training",
      "title": "Digital Setup And Training",
      "image": "https://picsum.photos/seed/simatu-technology-digital-digital-setup-and-training/900/900",
      "alt": "Digital Setup And Training",
      "description": "Digital Setup And Training services from independent providers.",
      "terms": [
        "digital setup and training",
        "digital setup and training"
      ]
    }
  ],
  "african-traditional": [
    {
      "id": "traditional-tailoring",
      "title": "Traditional Tailoring",
      "image": "https://picsum.photos/seed/simatu-african-traditional-traditional-tailoring/900/900",
      "alt": "Traditional Tailoring",
      "description": "Traditional Tailoring services from independent providers.",
      "terms": [
        "traditional tailoring",
        "traditional tailoring"
      ]
    },
    {
      "id": "traditional-wear-design-and-made-to-measure-manufacturing",
      "title": "Traditional Wear Design And Made To Measure Manufacturing",
      "image": "https://picsum.photos/seed/simatu-african-traditional-traditional-wear-design-and-made-to-measure-manufacturing/900/900",
      "alt": "Traditional Wear Design And Made To Measure Manufacturing",
      "description": "Traditional Wear Design And Made To Measure Manufacturing services from independent providers.",
      "terms": [
        "traditional wear design and made to measure manufacturing",
        "traditional wear design and made to measure manufacturing"
      ]
    },
    {
      "id": "beadwork",
      "title": "Beadwork",
      "image": "https://picsum.photos/seed/simatu-african-traditional-beadwork/900/900",
      "alt": "Beadwork",
      "description": "Beadwork services from independent providers.",
      "terms": [
        "beadwork",
        "beadwork"
      ]
    },
    {
      "id": "cultural-attire-styling",
      "title": "Cultural Attire Styling",
      "image": "https://picsum.photos/seed/simatu-african-traditional-cultural-attire-styling/900/900",
      "alt": "Cultural Attire Styling",
      "description": "Cultural Attire Styling services from independent providers.",
      "terms": [
        "cultural attire styling",
        "cultural attire styling"
      ]
    },
    {
      "id": "traditional-craft-commissions",
      "title": "Traditional Craft Commissions",
      "image": "https://picsum.photos/seed/simatu-african-traditional-traditional-craft-commissions/900/900",
      "alt": "Traditional Craft Commissions",
      "description": "Traditional Craft Commissions services from independent providers.",
      "terms": [
        "traditional craft commissions",
        "traditional craft commissions"
      ]
    },
    {
      "id": "ceremonial-preparation",
      "title": "Ceremonial Preparation",
      "image": "https://picsum.photos/seed/simatu-african-traditional-ceremonial-preparation/900/900",
      "alt": "Ceremonial Preparation",
      "description": "Ceremonial Preparation services from independent providers.",
      "terms": [
        "ceremonial preparation",
        "ceremonial preparation"
      ]
    },
    {
      "id": "cultural-event-services",
      "title": "Cultural Event Services",
      "image": "https://picsum.photos/seed/simatu-african-traditional-cultural-event-services/900/900",
      "alt": "Cultural Event Services",
      "description": "Cultural Event Services services from independent providers.",
      "terms": [
        "cultural event services",
        "cultural event services"
      ]
    },
    {
      "id": "heritage-and-cultural-consulting",
      "title": "Heritage And Cultural Consulting",
      "image": "https://picsum.photos/seed/simatu-african-traditional-heritage-and-cultural-consulting/900/900",
      "alt": "Heritage And Cultural Consulting",
      "description": "Heritage And Cultural Consulting services from independent providers.",
      "terms": [
        "heritage and cultural consulting",
        "heritage and cultural consulting"
      ]
    },
    {
      "id": "african-textile-craft",
      "title": "African Textile Craft",
      "image": "https://picsum.photos/seed/simatu-african-traditional-african-textile-craft/900/900",
      "alt": "African Textile Craft",
      "description": "African Textile Craft services from independent providers.",
      "terms": [
        "african textile craft",
        "african textile craft"
      ]
    },
    {
      "id": "handiwork",
      "title": "Handiwork",
      "image": "https://picsum.photos/seed/simatu-african-traditional-handiwork/900/900",
      "alt": "Handiwork",
      "description": "Handiwork services from independent providers.",
      "terms": [
        "handiwork",
        "traditional handiwork"
      ]
    },
    {
      "id": "handyman-services",
      "title": "Handyman Services",
      "image": "https://picsum.photos/seed/simatu-african-traditional-handyman-services/900/900",
      "alt": "Handyman Services",
      "description": "Hands-on handyman and practical repair services in African and traditional community contexts.",
      "terms": [
        "handyman",
        "handyman services",
        "traditional home repairs"
      ]
    }
  ],
  "fashion-textile-services": [
    {
      "id": "clothing-alterations",
      "title": "Clothing Alterations",
      "image": "https://picsum.photos/seed/simatu-fashion-textile-services-clothing-alterations/900/900",
      "alt": "Clothing Alterations",
      "description": "Clothing Alterations services from independent providers.",
      "terms": [
        "clothing alterations",
        "clothing alterations"
      ]
    },
    {
      "id": "bespoke-tailoring",
      "title": "Bespoke Tailoring",
      "image": "https://picsum.photos/seed/simatu-fashion-textile-services-bespoke-tailoring/900/900",
      "alt": "Bespoke Tailoring",
      "description": "Bespoke Tailoring services from independent providers.",
      "terms": [
        "bespoke tailoring",
        "bespoke tailoring"
      ]
    },
    {
      "id": "garment-construction",
      "title": "Garment Construction",
      "image": "https://picsum.photos/seed/simatu-fashion-textile-services-garment-construction/900/900",
      "alt": "Garment Construction",
      "description": "Garment Construction services from independent providers.",
      "terms": [
        "garment construction",
        "garment construction"
      ]
    },
    {
      "id": "pattern-making",
      "title": "Pattern Making",
      "image": "https://picsum.photos/seed/simatu-fashion-textile-services-pattern-making/900/900",
      "alt": "Pattern Making",
      "description": "Pattern Making services from independent providers.",
      "terms": [
        "pattern making",
        "pattern making"
      ]
    },
    {
      "id": "sewing-services",
      "title": "Sewing Services",
      "image": "https://picsum.photos/seed/simatu-fashion-textile-services-sewing-services/900/900",
      "alt": "Sewing Services",
      "description": "Sewing Services services from independent providers.",
      "terms": [
        "sewing services",
        "sewing services"
      ]
    },
    {
      "id": "embroidery",
      "title": "Embroidery",
      "image": "https://picsum.photos/seed/simatu-fashion-textile-services-embroidery/900/900",
      "alt": "Embroidery",
      "description": "Embroidery services from independent providers.",
      "terms": [
        "embroidery",
        "embroidery"
      ]
    },
    {
      "id": "textile-repair",
      "title": "Textile Repair",
      "image": "https://picsum.photos/seed/simatu-fashion-textile-services-textile-repair/900/900",
      "alt": "Textile Repair",
      "description": "Textile Repair services from independent providers.",
      "terms": [
        "textile repair",
        "textile repair"
      ]
    },
    {
      "id": "fashion-design",
      "title": "Fashion Design",
      "image": "https://picsum.photos/seed/simatu-fashion-textile-services-fashion-design/900/900",
      "alt": "Fashion Design",
      "description": "Fashion Design services from independent providers.",
      "terms": [
        "fashion design",
        "fashion design"
      ]
    },
    {
      "id": "wardrobe-styling",
      "title": "Wardrobe Styling",
      "image": "https://picsum.photos/seed/simatu-fashion-textile-services-wardrobe-styling/900/900",
      "alt": "Wardrobe Styling",
      "description": "Wardrobe Styling services from independent providers.",
      "terms": [
        "wardrobe styling",
        "wardrobe styling"
      ]
    },
    {
      "id": "costume-design",
      "title": "Costume Design",
      "image": "https://picsum.photos/seed/simatu-fashion-textile-services-costume-design/900/900",
      "alt": "Costume Design",
      "description": "Costume Design services from independent providers.",
      "terms": [
        "costume design",
        "costume design"
      ]
    },
    {
      "id": "garment-fitting",
      "title": "Garment Fitting",
      "image": "https://picsum.photos/seed/simatu-fashion-textile-services-garment-fitting/900/900",
      "alt": "Garment Fitting",
      "description": "Garment Fitting services from independent providers.",
      "terms": [
        "garment fitting",
        "garment fitting"
      ]
    }
  ],
  "automotive": [
    {
      "id": "mechanical-repairs",
      "title": "Mechanical Repairs",
      "image": "https://picsum.photos/seed/simatu-automotive-mechanical-repairs/900/900",
      "alt": "Mechanical Repairs",
      "description": "Mechanical Repairs services from independent providers.",
      "terms": [
        "mechanical repairs",
        "mechanical repairs"
      ]
    },
    {
      "id": "vehicle-diagnostics",
      "title": "Vehicle Diagnostics",
      "image": "https://picsum.photos/seed/simatu-automotive-vehicle-diagnostics/900/900",
      "alt": "Vehicle Diagnostics",
      "description": "Vehicle Diagnostics services from independent providers.",
      "terms": [
        "vehicle diagnostics",
        "vehicle diagnostics"
      ]
    },
    {
      "id": "auto-electrical",
      "title": "Auto Electrical",
      "image": "https://picsum.photos/seed/simatu-automotive-auto-electrical/900/900",
      "alt": "Auto Electrical",
      "description": "Auto Electrical services from independent providers.",
      "terms": [
        "auto electrical",
        "auto electrical"
      ]
    },
    {
      "id": "tyre-and-wheel-services",
      "title": "Tyre And Wheel Services",
      "image": "https://picsum.photos/seed/simatu-automotive-tyre-and-wheel-services/900/900",
      "alt": "Tyre And Wheel Services",
      "description": "Tyre And Wheel Services services from independent providers.",
      "terms": [
        "tyre and wheel services",
        "tyre and wheel services"
      ]
    },
    {
      "id": "mobile-detailing",
      "title": "Mobile Detailing",
      "image": "https://picsum.photos/seed/simatu-automotive-mobile-detailing/900/900",
      "alt": "Mobile Detailing",
      "description": "Mobile Detailing services from independent providers.",
      "terms": [
        "mobile detailing",
        "mobile detailing"
      ]
    },
    {
      "id": "car-washing",
      "title": "Car Washing",
      "image": "https://picsum.photos/seed/simatu-automotive-car-washing/900/900",
      "alt": "Car Washing",
      "description": "Car Washing services from independent providers.",
      "terms": [
        "car washing",
        "car washing"
      ]
    },
    {
      "id": "vehicle-inspections",
      "title": "Vehicle Inspections",
      "image": "https://picsum.photos/seed/simatu-automotive-vehicle-inspections/900/900",
      "alt": "Vehicle Inspections",
      "description": "Vehicle Inspections services from independent providers.",
      "terms": [
        "vehicle inspections",
        "vehicle inspections"
      ]
    },
    {
      "id": "roadside-assistance",
      "title": "Roadside Assistance",
      "image": "https://picsum.photos/seed/simatu-automotive-roadside-assistance/900/900",
      "alt": "Roadside Assistance",
      "description": "Roadside Assistance services from independent providers.",
      "terms": [
        "roadside assistance",
        "roadside assistance"
      ]
    },
    {
      "id": "towing",
      "title": "Towing",
      "image": "https://picsum.photos/seed/simatu-automotive-towing/900/900",
      "alt": "Towing",
      "description": "Towing services from independent providers.",
      "terms": [
        "towing",
        "towing"
      ]
    },
    {
      "id": "vehicle-customisation",
      "title": "Vehicle Customisation",
      "image": "https://picsum.photos/seed/simatu-automotive-vehicle-customisation/900/900",
      "alt": "Vehicle Customisation",
      "description": "Vehicle Customisation services from independent providers.",
      "terms": [
        "vehicle customisation",
        "vehicle customisation"
      ]
    }
  ],
  "events-entertainment": [
    {
      "id": "event-planning",
      "title": "Event Planning",
      "image": "https://picsum.photos/seed/simatu-events-entertainment-event-planning/900/900",
      "alt": "Event Planning",
      "description": "Event Planning services from independent providers.",
      "terms": [
        "event planning",
        "event planning"
      ]
    },
    {
      "id": "coordination",
      "title": "Coordination",
      "image": "https://picsum.photos/seed/simatu-events-entertainment-coordination/900/900",
      "alt": "Coordination",
      "description": "Coordination services from independent providers.",
      "terms": [
        "coordination",
        "coordination"
      ]
    },
    {
      "id": "dj-services",
      "title": "Dj Services",
      "image": "https://picsum.photos/seed/simatu-events-entertainment-dj-services/900/900",
      "alt": "Dj Services",
      "description": "Dj Services services from independent providers.",
      "terms": [
        "dj services",
        "dj services"
      ]
    },
    {
      "id": "mc-and-hosting",
      "title": "Mc And Hosting",
      "image": "https://picsum.photos/seed/simatu-events-entertainment-mc-and-hosting/900/900",
      "alt": "Mc And Hosting",
      "description": "Mc And Hosting services from independent providers.",
      "terms": [
        "mc and hosting",
        "mc and hosting"
      ]
    },
    {
      "id": "sound-and-lighting",
      "title": "Sound And Lighting",
      "image": "https://picsum.photos/seed/simatu-events-entertainment-sound-and-lighting/900/900",
      "alt": "Sound And Lighting",
      "description": "Sound And Lighting services from independent providers.",
      "terms": [
        "sound and lighting",
        "sound and lighting"
      ]
    },
    {
      "id": "event-setup",
      "title": "Event Setup",
      "image": "https://picsum.photos/seed/simatu-events-entertainment-event-setup/900/900",
      "alt": "Event Setup",
      "description": "Event Setup services from independent providers.",
      "terms": [
        "event setup",
        "event setup"
      ]
    },
    {
      "id": "decor-and-styling",
      "title": "Decor And Styling",
      "image": "https://picsum.photos/seed/simatu-events-entertainment-decor-and-styling/900/900",
      "alt": "Decor And Styling",
      "description": "Decor And Styling services from independent providers.",
      "terms": [
        "decor and styling",
        "decor and styling"
      ]
    },
    {
      "id": "venue-coordination",
      "title": "Venue Coordination",
      "image": "https://picsum.photos/seed/simatu-events-entertainment-venue-coordination/900/900",
      "alt": "Venue Coordination",
      "description": "Venue Coordination services from independent providers.",
      "terms": [
        "venue coordination",
        "venue coordination"
      ]
    },
    {
      "id": "performers",
      "title": "Performers",
      "image": "https://picsum.photos/seed/simatu-events-entertainment-performers/900/900",
      "alt": "Performers",
      "description": "Performers services from independent providers.",
      "terms": [
        "performers",
        "performers"
      ]
    },
    {
      "id": "event-equipment-operation",
      "title": "Event Equipment Operation",
      "image": "https://picsum.photos/seed/simatu-events-entertainment-event-equipment-operation/900/900",
      "alt": "Event Equipment Operation",
      "description": "Event Equipment Operation services from independent providers.",
      "terms": [
        "event equipment operation",
        "event equipment operation"
      ]
    }
  ],
  "food-catering": [
    {
      "id": "event-catering",
      "title": "Event Catering",
      "image": "https://picsum.photos/seed/simatu-food-catering-event-catering/900/900",
      "alt": "Event Catering",
      "description": "Event Catering services from independent providers.",
      "terms": [
        "event catering",
        "event catering"
      ]
    },
    {
      "id": "private-chef",
      "title": "Private Chef",
      "image": "https://picsum.photos/seed/simatu-food-catering-private-chef/900/900",
      "alt": "Private Chef",
      "description": "Private Chef services from independent providers.",
      "terms": [
        "private chef",
        "private chef"
      ]
    },
    {
      "id": "meal-preparation",
      "title": "Meal Preparation",
      "image": "https://picsum.photos/seed/simatu-food-catering-meal-preparation/900/900",
      "alt": "Meal Preparation",
      "description": "Meal Preparation services from independent providers.",
      "terms": [
        "meal preparation",
        "meal preparation"
      ]
    },
    {
      "id": "baking-for-events",
      "title": "Baking For Events",
      "image": "https://picsum.photos/seed/simatu-food-catering-baking-for-events/900/900",
      "alt": "Baking For Events",
      "description": "Baking For Events services from independent providers.",
      "terms": [
        "baking for events",
        "baking for events"
      ]
    },
    {
      "id": "mobile-food-service",
      "title": "Mobile Food Service",
      "image": "https://picsum.photos/seed/simatu-food-catering-mobile-food-service/900/900",
      "alt": "Mobile Food Service",
      "description": "Mobile Food Service services from independent providers.",
      "terms": [
        "mobile food service",
        "mobile food service"
      ]
    },
    {
      "id": "barista-service",
      "title": "Barista Service",
      "image": "https://picsum.photos/seed/simatu-food-catering-barista-service/900/900",
      "alt": "Barista Service",
      "description": "Barista Service services from independent providers.",
      "terms": [
        "barista service",
        "barista service"
      ]
    },
    {
      "id": "food-preparation-classes",
      "title": "Food Preparation Classes",
      "image": "https://picsum.photos/seed/simatu-food-catering-food-preparation-classes/900/900",
      "alt": "Food Preparation Classes",
      "description": "Food Preparation Classes services from independent providers.",
      "terms": [
        "food preparation classes",
        "food preparation classes"
      ]
    },
    {
      "id": "kitchen-staffing",
      "title": "Kitchen Staffing",
      "image": "https://picsum.photos/seed/simatu-food-catering-kitchen-staffing/900/900",
      "alt": "Kitchen Staffing",
      "description": "Kitchen Staffing services from independent providers.",
      "terms": [
        "kitchen staffing",
        "kitchen staffing"
      ]
    }
  ],
  "education-skills": [
    {
      "id": "academic-tutoring",
      "title": "Academic Tutoring",
      "image": "https://picsum.photos/seed/simatu-education-skills-academic-tutoring/900/900",
      "alt": "Academic Tutoring",
      "description": "Academic Tutoring services from independent providers.",
      "terms": [
        "academic tutoring",
        "academic tutoring"
      ]
    },
    {
      "id": "exam-preparation",
      "title": "Exam Preparation",
      "image": "https://picsum.photos/seed/simatu-education-skills-exam-preparation/900/900",
      "alt": "Exam Preparation",
      "description": "Exam Preparation services from independent providers.",
      "terms": [
        "exam preparation",
        "exam preparation"
      ]
    },
    {
      "id": "language-lessons",
      "title": "Language Lessons",
      "image": "https://picsum.photos/seed/simatu-education-skills-language-lessons/900/900",
      "alt": "Language Lessons",
      "description": "Language Lessons services from independent providers.",
      "terms": [
        "language lessons",
        "language lessons"
      ]
    },
    {
      "id": "music-lessons",
      "title": "Music Lessons",
      "image": "https://picsum.photos/seed/simatu-education-skills-music-lessons/900/900",
      "alt": "Music Lessons",
      "description": "Music Lessons services from independent providers.",
      "terms": [
        "music lessons",
        "music lessons"
      ]
    },
    {
      "id": "coding-and-digital-literacy",
      "title": "Coding And Digital Literacy",
      "image": "https://picsum.photos/seed/simatu-education-skills-coding-and-digital-literacy/900/900",
      "alt": "Coding And Digital Literacy",
      "description": "Coding And Digital Literacy services from independent providers.",
      "terms": [
        "coding and digital literacy",
        "coding and digital literacy"
      ]
    },
    {
      "id": "vocational-training",
      "title": "Vocational Training",
      "image": "https://picsum.photos/seed/simatu-education-skills-vocational-training/900/900",
      "alt": "Vocational Training",
      "description": "Vocational Training services from independent providers.",
      "terms": [
        "vocational training",
        "vocational training"
      ]
    },
    {
      "id": "professional-coaching",
      "title": "Professional Coaching",
      "image": "https://picsum.photos/seed/simatu-education-skills-professional-coaching/900/900",
      "alt": "Professional Coaching",
      "description": "Professional Coaching services from independent providers.",
      "terms": [
        "professional coaching",
        "professional coaching"
      ]
    },
    {
      "id": "skills-workshops",
      "title": "Skills Workshops",
      "image": "https://picsum.photos/seed/simatu-education-skills-skills-workshops/900/900",
      "alt": "Skills Workshops",
      "description": "Skills Workshops services from independent providers.",
      "terms": [
        "skills workshops",
        "skills workshops"
      ]
    },
    {
      "id": "mentorship",
      "title": "Mentorship",
      "image": "https://picsum.photos/seed/simatu-education-skills-mentorship/900/900",
      "alt": "Mentorship",
      "description": "Mentorship services from independent providers.",
      "terms": [
        "mentorship",
        "mentorship"
      ]
    }
  ],
  "health-wellness": [
    {
      "id": "licensed-clinical-services",
      "title": "Licensed Clinical Services",
      "image": "https://picsum.photos/seed/simatu-health-wellness-licensed-clinical-services/900/900",
      "alt": "Licensed Clinical Services",
      "description": "Licensed Clinical Services services from independent providers.",
      "terms": [
        "licensed clinical services",
        "licensed clinical services"
      ]
    },
    {
      "id": "physiotherapy",
      "title": "Physiotherapy",
      "image": "https://picsum.photos/seed/simatu-health-wellness-physiotherapy/900/900",
      "alt": "Physiotherapy",
      "description": "Physiotherapy services from independent providers.",
      "terms": [
        "physiotherapy",
        "physiotherapy"
      ]
    },
    {
      "id": "counselling-and-therapy",
      "title": "Counselling And Therapy",
      "image": "https://picsum.photos/seed/simatu-health-wellness-counselling-and-therapy/900/900",
      "alt": "Counselling And Therapy",
      "description": "Counselling And Therapy services from independent providers.",
      "terms": [
        "counselling and therapy",
        "counselling and therapy"
      ]
    },
    {
      "id": "occupational-therapy",
      "title": "Occupational Therapy",
      "image": "https://picsum.photos/seed/simatu-health-wellness-occupational-therapy/900/900",
      "alt": "Occupational Therapy",
      "description": "Occupational Therapy services from independent providers.",
      "terms": [
        "occupational therapy",
        "occupational therapy"
      ]
    },
    {
      "id": "personal-training",
      "title": "Personal Training",
      "image": "https://picsum.photos/seed/simatu-health-wellness-personal-training/900/900",
      "alt": "Personal Training",
      "description": "Personal Training services from independent providers.",
      "terms": [
        "personal training",
        "personal training"
      ]
    },
    {
      "id": "fitness-coaching",
      "title": "Fitness Coaching",
      "image": "https://picsum.photos/seed/simatu-health-wellness-fitness-coaching/900/900",
      "alt": "Fitness Coaching",
      "description": "Fitness Coaching services from independent providers.",
      "terms": [
        "fitness coaching",
        "fitness coaching"
      ]
    },
    {
      "id": "wellness-consultations",
      "title": "Wellness Consultations",
      "image": "https://picsum.photos/seed/simatu-health-wellness-wellness-consultations/900/900",
      "alt": "Wellness Consultations",
      "description": "Wellness Consultations services from independent providers.",
      "terms": [
        "wellness consultations",
        "wellness consultations"
      ]
    },
    {
      "id": "nutrition-services",
      "title": "Nutrition Services",
      "image": "https://picsum.photos/seed/simatu-health-wellness-nutrition-services/900/900",
      "alt": "Nutrition Services",
      "description": "Nutrition Services services from independent providers.",
      "terms": [
        "nutrition services",
        "nutrition services"
      ]
    },
    {
      "id": "massage-therapy",
      "title": "Massage Therapy",
      "image": "https://picsum.photos/seed/simatu-health-wellness-massage-therapy/900/900",
      "alt": "Massage Therapy",
      "description": "Massage Therapy services from independent providers.",
      "terms": [
        "massage therapy",
        "massage therapy"
      ]
    }
  ],
  "professional-business": [
    {
      "id": "accounting",
      "title": "Accounting",
      "image": "https://picsum.photos/seed/simatu-professional-business-accounting/900/900",
      "alt": "Accounting",
      "description": "Accounting services from independent providers.",
      "terms": [
        "accounting",
        "accounting"
      ]
    },
    {
      "id": "bookkeeping",
      "title": "Bookkeeping",
      "image": "https://picsum.photos/seed/simatu-professional-business-bookkeeping/900/900",
      "alt": "Bookkeeping",
      "description": "Bookkeeping services from independent providers.",
      "terms": [
        "bookkeeping",
        "bookkeeping"
      ]
    },
    {
      "id": "tax-preparation",
      "title": "Tax Preparation",
      "image": "https://picsum.photos/seed/simatu-professional-business-tax-preparation/900/900",
      "alt": "Tax Preparation",
      "description": "Tax Preparation services from independent providers.",
      "terms": [
        "tax preparation",
        "tax preparation"
      ]
    },
    {
      "id": "legal-consultation",
      "title": "Legal Consultation",
      "image": "https://picsum.photos/seed/simatu-professional-business-legal-consultation/900/900",
      "alt": "Legal Consultation",
      "description": "Legal Consultation services from independent providers.",
      "terms": [
        "legal consultation",
        "legal consultation"
      ]
    },
    {
      "id": "business-registration-support",
      "title": "Business Registration Support",
      "image": "https://picsum.photos/seed/simatu-professional-business-business-registration-support/900/900",
      "alt": "Business Registration Support",
      "description": "Business Registration Support services from independent providers.",
      "terms": [
        "business registration support",
        "business registration support"
      ]
    },
    {
      "id": "hr-services",
      "title": "Hr Services",
      "image": "https://picsum.photos/seed/simatu-professional-business-hr-services/900/900",
      "alt": "Hr Services",
      "description": "Hr Services services from independent providers.",
      "terms": [
        "hr services",
        "hr services"
      ]
    },
    {
      "id": "recruitment",
      "title": "Recruitment",
      "image": "https://picsum.photos/seed/simatu-professional-business-recruitment/900/900",
      "alt": "Recruitment",
      "description": "Recruitment services from independent providers.",
      "terms": [
        "recruitment",
        "recruitment"
      ]
    },
    {
      "id": "business-consulting",
      "title": "Business Consulting",
      "image": "https://picsum.photos/seed/simatu-professional-business-business-consulting/900/900",
      "alt": "Business Consulting",
      "description": "Business Consulting services from independent providers.",
      "terms": [
        "business consulting",
        "business consulting"
      ]
    },
    {
      "id": "admin-support",
      "title": "Admin Support",
      "image": "https://picsum.photos/seed/simatu-professional-business-admin-support/900/900",
      "alt": "Admin Support",
      "description": "Admin Support services from independent providers.",
      "terms": [
        "admin support",
        "admin support"
      ]
    },
    {
      "id": "compliance-services",
      "title": "Compliance Services",
      "image": "https://picsum.photos/seed/simatu-professional-business-compliance-services/900/900",
      "alt": "Compliance Services",
      "description": "Compliance Services services from independent providers.",
      "terms": [
        "compliance services",
        "compliance services"
      ]
    }
  ],
  "transport-moving": [
    {
      "id": "local-transport",
      "title": "Local Transport",
      "image": "https://picsum.photos/seed/simatu-transport-moving-local-transport/900/900",
      "alt": "Local Transport",
      "description": "Local Transport services from independent providers.",
      "terms": [
        "local transport",
        "local transport"
      ]
    },
    {
      "id": "private-driver",
      "title": "Private Driver",
      "image": "https://picsum.photos/seed/simatu-transport-moving-private-driver/900/900",
      "alt": "Private Driver",
      "description": "Private Driver services from independent providers.",
      "terms": [
        "private driver",
        "private driver"
      ]
    },
    {
      "id": "airport-transfer",
      "title": "Airport Transfer",
      "image": "https://picsum.photos/seed/simatu-transport-moving-airport-transfer/900/900",
      "alt": "Airport Transfer",
      "description": "Airport Transfer services from independent providers.",
      "terms": [
        "airport transfer",
        "airport transfer"
      ]
    },
    {
      "id": "moving-services",
      "title": "Moving Services",
      "image": "https://picsum.photos/seed/simatu-transport-moving-moving-services/900/900",
      "alt": "Moving Services",
      "description": "Moving Services services from independent providers.",
      "terms": [
        "moving services",
        "moving services"
      ]
    },
    {
      "id": "furniture-removal",
      "title": "Furniture Removal",
      "image": "https://picsum.photos/seed/simatu-transport-moving-furniture-removal/900/900",
      "alt": "Furniture Removal",
      "description": "Furniture Removal services from independent providers.",
      "terms": [
        "furniture removal",
        "furniture removal"
      ]
    },
    {
      "id": "courier-services",
      "title": "Courier Services",
      "image": "https://picsum.photos/seed/simatu-transport-moving-courier-services/900/900",
      "alt": "Courier Services",
      "description": "Courier Services services from independent providers.",
      "terms": [
        "courier services",
        "courier services"
      ]
    },
    {
      "id": "delivery-services",
      "title": "Delivery Services",
      "image": "https://picsum.photos/seed/simatu-transport-moving-delivery-services/900/900",
      "alt": "Delivery Services",
      "description": "Delivery Services services from independent providers.",
      "terms": [
        "delivery services",
        "delivery services"
      ]
    },
    {
      "id": "vehicle-with-driver-hire",
      "title": "Vehicle With Driver Hire",
      "image": "https://picsum.photos/seed/simatu-transport-moving-vehicle-with-driver-hire/900/900",
      "alt": "Vehicle With Driver Hire",
      "description": "Vehicle With Driver Hire services from independent providers.",
      "terms": [
        "vehicle with driver hire",
        "vehicle with driver hire"
      ]
    },
    {
      "id": "packing-and-relocation-assistance",
      "title": "Packing And Relocation Assistance",
      "image": "https://picsum.photos/seed/simatu-transport-moving-packing-and-relocation-assistance/900/900",
      "alt": "Packing And Relocation Assistance",
      "description": "Packing And Relocation Assistance services from independent providers.",
      "terms": [
        "packing and relocation assistance",
        "packing and relocation assistance"
      ]
    }
  ],
  "kids-family": [
    {
      "id": "babysitting",
      "title": "Babysitting",
      "image": "https://picsum.photos/seed/simatu-kids-family-babysitting/900/900",
      "alt": "Babysitting",
      "description": "Babysitting services from independent providers.",
      "terms": [
        "babysitting",
        "babysitting"
      ]
    },
    {
      "id": "nanny-services",
      "title": "Nanny Services",
      "image": "https://picsum.photos/seed/simatu-kids-family-nanny-services/900/900",
      "alt": "Nanny Services",
      "description": "Nanny Services services from independent providers.",
      "terms": [
        "nanny services",
        "nanny services"
      ]
    },
    {
      "id": "childcare",
      "title": "Childcare",
      "image": "https://picsum.photos/seed/simatu-kids-family-childcare/900/900",
      "alt": "Childcare",
      "description": "Childcare services from independent providers.",
      "terms": [
        "childcare",
        "childcare"
      ]
    },
    {
      "id": "after-school-care",
      "title": "After School Care",
      "image": "https://picsum.photos/seed/simatu-kids-family-after-school-care/900/900",
      "alt": "After School Care",
      "description": "After School Care services from independent providers.",
      "terms": [
        "after school care",
        "after school care"
      ]
    },
    {
      "id": "maternity-and-newborn-support",
      "title": "Maternity And Newborn Support",
      "image": "https://picsum.photos/seed/simatu-kids-family-maternity-and-newborn-support/900/900",
      "alt": "Maternity And Newborn Support",
      "description": "Maternity And Newborn Support services from independent providers.",
      "terms": [
        "maternity and newborn support",
        "maternity and newborn support"
      ]
    },
    {
      "id": "family-assistance",
      "title": "Family Assistance",
      "image": "https://picsum.photos/seed/simatu-kids-family-family-assistance/900/900",
      "alt": "Family Assistance",
      "description": "Family Assistance services from independent providers.",
      "terms": [
        "family assistance",
        "family assistance"
      ]
    },
    {
      "id": "elderly-companionship",
      "title": "Elderly Companionship",
      "image": "https://picsum.photos/seed/simatu-kids-family-elderly-companionship/900/900",
      "alt": "Elderly Companionship",
      "description": "Elderly Companionship services from independent providers.",
      "terms": [
        "elderly companionship",
        "elderly companionship"
      ]
    },
    {
      "id": "supervised-activity-services",
      "title": "Supervised Activity Services",
      "image": "https://picsum.photos/seed/simatu-kids-family-supervised-activity-services/900/900",
      "alt": "Supervised Activity Services",
      "description": "Supervised Activity Services services from independent providers.",
      "terms": [
        "supervised activity services",
        "supervised activity services"
      ]
    }
  ],
  "pets-animal-care": [
    {
      "id": "pet-grooming",
      "title": "Pet Grooming",
      "image": "https://picsum.photos/seed/simatu-pets-animal-care-pet-grooming/900/900",
      "alt": "Pet Grooming",
      "description": "Pet Grooming services from independent providers.",
      "terms": [
        "pet grooming",
        "pet grooming"
      ]
    },
    {
      "id": "dog-walking",
      "title": "Dog Walking",
      "image": "https://picsum.photos/seed/simatu-pets-animal-care-dog-walking/900/900",
      "alt": "Dog Walking",
      "description": "Dog Walking services from independent providers.",
      "terms": [
        "dog walking",
        "dog walking"
      ]
    },
    {
      "id": "pet-sitting",
      "title": "Pet Sitting",
      "image": "https://picsum.photos/seed/simatu-pets-animal-care-pet-sitting/900/900",
      "alt": "Pet Sitting",
      "description": "Pet Sitting services from independent providers.",
      "terms": [
        "pet sitting",
        "pet sitting"
      ]
    },
    {
      "id": "pet-training",
      "title": "Pet Training",
      "image": "https://picsum.photos/seed/simatu-pets-animal-care-pet-training/900/900",
      "alt": "Pet Training",
      "description": "Pet Training services from independent providers.",
      "terms": [
        "pet training",
        "pet training"
      ]
    },
    {
      "id": "boarding",
      "title": "Boarding",
      "image": "https://picsum.photos/seed/simatu-pets-animal-care-boarding/900/900",
      "alt": "Boarding",
      "description": "Boarding services from independent providers.",
      "terms": [
        "boarding",
        "boarding"
      ]
    },
    {
      "id": "animal-transport",
      "title": "Animal Transport",
      "image": "https://picsum.photos/seed/simatu-pets-animal-care-animal-transport/900/900",
      "alt": "Animal Transport",
      "description": "Animal Transport services from independent providers.",
      "terms": [
        "animal transport",
        "animal transport"
      ]
    },
    {
      "id": "licensed-veterinary-services",
      "title": "Licensed Veterinary Services",
      "image": "https://picsum.photos/seed/simatu-pets-animal-care-licensed-veterinary-services/900/900",
      "alt": "Licensed Veterinary Services",
      "description": "Licensed Veterinary Services services from independent providers.",
      "terms": [
        "licensed veterinary services",
        "licensed veterinary services"
      ]
    },
    {
      "id": "basic-animal-care",
      "title": "Basic Animal Care",
      "image": "https://picsum.photos/seed/simatu-pets-animal-care-basic-animal-care/900/900",
      "alt": "Basic Animal Care",
      "description": "Basic Animal Care services from independent providers.",
      "terms": [
        "basic animal care",
        "basic animal care"
      ]
    }
  ],
  "creative-media": [
    {
      "id": "photography",
      "title": "Photography",
      "image": "https://picsum.photos/seed/simatu-creative-media-photography/900/900",
      "alt": "Photography",
      "description": "Photography services from independent providers.",
      "terms": [
        "photography",
        "photography"
      ]
    },
    {
      "id": "videography",
      "title": "Videography",
      "image": "https://picsum.photos/seed/simatu-creative-media-videography/900/900",
      "alt": "Videography",
      "description": "Videography services from independent providers.",
      "terms": [
        "videography",
        "videography"
      ]
    },
    {
      "id": "editing",
      "title": "Editing",
      "image": "https://picsum.photos/seed/simatu-creative-media-editing/900/900",
      "alt": "Editing",
      "description": "Editing services from independent providers.",
      "terms": [
        "editing",
        "editing"
      ]
    },
    {
      "id": "graphic-design",
      "title": "Graphic Design",
      "image": "https://picsum.photos/seed/simatu-creative-media-graphic-design/900/900",
      "alt": "Graphic Design",
      "description": "Graphic Design services from independent providers.",
      "terms": [
        "graphic design",
        "graphic design"
      ]
    },
    {
      "id": "branding",
      "title": "Branding",
      "image": "https://picsum.photos/seed/simatu-creative-media-branding/900/900",
      "alt": "Branding",
      "description": "Branding services from independent providers.",
      "terms": [
        "branding",
        "branding"
      ]
    },
    {
      "id": "illustration",
      "title": "Illustration",
      "image": "https://picsum.photos/seed/simatu-creative-media-illustration/900/900",
      "alt": "Illustration",
      "description": "Illustration services from independent providers.",
      "terms": [
        "illustration",
        "illustration"
      ]
    },
    {
      "id": "copywriting",
      "title": "Copywriting",
      "image": "https://picsum.photos/seed/simatu-creative-media-copywriting/900/900",
      "alt": "Copywriting",
      "description": "Copywriting services from independent providers.",
      "terms": [
        "copywriting",
        "copywriting"
      ]
    },
    {
      "id": "content-production",
      "title": "Content Production",
      "image": "https://picsum.photos/seed/simatu-creative-media-content-production/900/900",
      "alt": "Content Production",
      "description": "Content Production services from independent providers.",
      "terms": [
        "content production",
        "content production"
      ]
    },
    {
      "id": "music-production",
      "title": "Music Production",
      "image": "https://picsum.photos/seed/simatu-creative-media-music-production/900/900",
      "alt": "Music Production",
      "description": "Music Production services from independent providers.",
      "terms": [
        "music production",
        "music production"
      ]
    },
    {
      "id": "voice-over",
      "title": "Voice Over",
      "image": "https://picsum.photos/seed/simatu-creative-media-voice-over/900/900",
      "alt": "Voice Over",
      "description": "Voice Over services from independent providers.",
      "terms": [
        "voice over",
        "voice over"
      ]
    },
    {
      "id": "animation",
      "title": "Animation",
      "image": "https://picsum.photos/seed/simatu-creative-media-animation/900/900",
      "alt": "Animation",
      "description": "Animation services from independent providers.",
      "terms": [
        "animation",
        "animation"
      ]
    },
    {
      "id": "printing-coordination",
      "title": "Printing Coordination",
      "image": "https://picsum.photos/seed/simatu-creative-media-printing-coordination/900/900",
      "alt": "Printing Coordination",
      "description": "Printing Coordination services from independent providers.",
      "terms": [
        "printing coordination",
        "printing coordination"
      ]
    }
  ],
  "cleaning-hygiene": [
    {
      "id": "home-cleaning",
      "title": "Home Cleaning",
      "image": "https://picsum.photos/seed/simatu-cleaning-hygiene-home-cleaning/900/900",
      "alt": "Home Cleaning",
      "description": "Home Cleaning services from independent providers.",
      "terms": [
        "home cleaning",
        "home cleaning"
      ]
    },
    {
      "id": "office-cleaning",
      "title": "Office Cleaning",
      "image": "https://picsum.photos/seed/simatu-cleaning-hygiene-office-cleaning/900/900",
      "alt": "Office Cleaning",
      "description": "Office Cleaning services from independent providers.",
      "terms": [
        "office cleaning",
        "office cleaning"
      ]
    },
    {
      "id": "deep-cleaning",
      "title": "Deep Cleaning",
      "image": "https://picsum.photos/seed/simatu-cleaning-hygiene-deep-cleaning/900/900",
      "alt": "Deep Cleaning",
      "description": "Deep Cleaning services from independent providers.",
      "terms": [
        "deep cleaning",
        "deep cleaning"
      ]
    },
    {
      "id": "move-in-move-out-cleaning",
      "title": "Move In Move Out Cleaning",
      "image": "https://picsum.photos/seed/simatu-cleaning-hygiene-move-in-move-out-cleaning/900/900",
      "alt": "Move In Move Out Cleaning",
      "description": "Move In Move Out Cleaning services from independent providers.",
      "terms": [
        "move in move out cleaning",
        "move in move out cleaning"
      ]
    },
    {
      "id": "laundry-and-ironing",
      "title": "Laundry And Ironing",
      "image": "https://picsum.photos/seed/simatu-cleaning-hygiene-laundry-and-ironing/900/900",
      "alt": "Laundry And Ironing",
      "description": "Laundry And Ironing services from independent providers.",
      "terms": [
        "laundry and ironing",
        "laundry and ironing"
      ]
    },
    {
      "id": "upholstery-cleaning",
      "title": "Upholstery Cleaning",
      "image": "https://picsum.photos/seed/simatu-cleaning-hygiene-upholstery-cleaning/900/900",
      "alt": "Upholstery Cleaning",
      "description": "Upholstery Cleaning services from independent providers.",
      "terms": [
        "upholstery cleaning",
        "upholstery cleaning"
      ]
    },
    {
      "id": "sanitation",
      "title": "Sanitation",
      "image": "https://picsum.photos/seed/simatu-cleaning-hygiene-sanitation/900/900",
      "alt": "Sanitation",
      "description": "Sanitation services from independent providers.",
      "terms": [
        "sanitation",
        "sanitation"
      ]
    },
    {
      "id": "waste-removal",
      "title": "Waste Removal",
      "image": "https://picsum.photos/seed/simatu-cleaning-hygiene-waste-removal/900/900",
      "alt": "Waste Removal",
      "description": "Waste Removal services from independent providers.",
      "terms": [
        "waste removal",
        "waste removal"
      ]
    },
    {
      "id": "hygiene-services",
      "title": "Hygiene Services",
      "image": "https://picsum.photos/seed/simatu-cleaning-hygiene-hygiene-services/900/900",
      "alt": "Hygiene Services",
      "description": "Hygiene Services services from independent providers.",
      "terms": [
        "hygiene services",
        "hygiene services"
      ]
    }
  ],
  "agriculture-outdoor": [
    {
      "id": "gardening",
      "title": "Gardening",
      "image": "https://picsum.photos/seed/simatu-agriculture-outdoor-gardening/900/900",
      "alt": "Gardening",
      "description": "Gardening services from independent providers.",
      "terms": [
        "gardening",
        "gardening"
      ]
    },
    {
      "id": "landscaping",
      "title": "Landscaping",
      "image": "https://picsum.photos/seed/simatu-agriculture-outdoor-landscaping/900/900",
      "alt": "Landscaping",
      "description": "Landscaping services from independent providers.",
      "terms": [
        "landscaping",
        "landscaping"
      ]
    },
    {
      "id": "lawn-care",
      "title": "Lawn Care",
      "image": "https://picsum.photos/seed/simatu-agriculture-outdoor-lawn-care/900/900",
      "alt": "Lawn Care",
      "description": "Lawn Care services from independent providers.",
      "terms": [
        "lawn care",
        "lawn care"
      ]
    },
    {
      "id": "tree-care",
      "title": "Tree Care",
      "image": "https://picsum.photos/seed/simatu-agriculture-outdoor-tree-care/900/900",
      "alt": "Tree Care",
      "description": "Tree Care services from independent providers.",
      "terms": [
        "tree care",
        "tree care"
      ]
    },
    {
      "id": "irrigation",
      "title": "Irrigation",
      "image": "https://picsum.photos/seed/simatu-agriculture-outdoor-irrigation/900/900",
      "alt": "Irrigation",
      "description": "Irrigation services from independent providers.",
      "terms": [
        "irrigation",
        "irrigation"
      ]
    },
    {
      "id": "fencing",
      "title": "Fencing",
      "image": "https://picsum.photos/seed/simatu-agriculture-outdoor-fencing/900/900",
      "alt": "Fencing",
      "description": "Fencing services from independent providers.",
      "terms": [
        "fencing",
        "fencing"
      ]
    },
    {
      "id": "farm-labour",
      "title": "Farm Labour",
      "image": "https://picsum.photos/seed/simatu-agriculture-outdoor-farm-labour/900/900",
      "alt": "Farm Labour",
      "description": "Farm Labour services from independent providers.",
      "terms": [
        "farm labour",
        "farm labour"
      ]
    },
    {
      "id": "crop-support",
      "title": "Crop Support",
      "image": "https://picsum.photos/seed/simatu-agriculture-outdoor-crop-support/900/900",
      "alt": "Crop Support",
      "description": "Crop Support services from independent providers.",
      "terms": [
        "crop support",
        "crop support"
      ]
    },
    {
      "id": "outdoor-maintenance",
      "title": "Outdoor Maintenance",
      "image": "https://picsum.photos/seed/simatu-agriculture-outdoor-outdoor-maintenance/900/900",
      "alt": "Outdoor Maintenance",
      "description": "Outdoor Maintenance services from independent providers.",
      "terms": [
        "outdoor maintenance",
        "outdoor maintenance"
      ]
    },
    {
      "id": "agricultural-equipment-operation",
      "title": "Agricultural Equipment Operation",
      "image": "https://picsum.photos/seed/simatu-agriculture-outdoor-agricultural-equipment-operation/900/900",
      "alt": "Agricultural Equipment Operation",
      "description": "Agricultural Equipment Operation services from independent providers.",
      "terms": [
        "agricultural equipment operation",
        "agricultural equipment operation"
      ]
    }
  ],
  "lifestyle-personal-assistance": [
    {
      "id": "personal-assistant",
      "title": "Personal Assistant",
      "image": "https://picsum.photos/seed/simatu-lifestyle-personal-assistance-personal-assistant/900/900",
      "alt": "Personal Assistant",
      "description": "Personal Assistant services from independent providers.",
      "terms": [
        "personal assistant",
        "personal assistant"
      ]
    },
    {
      "id": "errands",
      "title": "Errands",
      "image": "https://picsum.photos/seed/simatu-lifestyle-personal-assistance-errands/900/900",
      "alt": "Errands",
      "description": "Errands services from independent providers.",
      "terms": [
        "errands",
        "errands"
      ]
    },
    {
      "id": "home-organisation",
      "title": "Home Organisation",
      "image": "https://picsum.photos/seed/simatu-lifestyle-personal-assistance-home-organisation/900/900",
      "alt": "Home Organisation",
      "description": "Home Organisation services from independent providers.",
      "terms": [
        "home organisation",
        "home organisation"
      ]
    },
    {
      "id": "concierge",
      "title": "Concierge",
      "image": "https://picsum.photos/seed/simatu-lifestyle-personal-assistance-concierge/900/900",
      "alt": "Concierge",
      "description": "Concierge services from independent providers.",
      "terms": [
        "concierge",
        "concierge"
      ]
    },
    {
      "id": "event-assistance",
      "title": "Event Assistance",
      "image": "https://picsum.photos/seed/simatu-lifestyle-personal-assistance-event-assistance/900/900",
      "alt": "Event Assistance",
      "description": "Event Assistance services from independent providers.",
      "terms": [
        "event assistance",
        "event assistance"
      ]
    },
    {
      "id": "personal-shopping-as-a-service",
      "title": "Personal Shopping As A Service",
      "image": "https://picsum.photos/seed/simatu-lifestyle-personal-assistance-personal-shopping-as-a-service/900/900",
      "alt": "Personal Shopping As A Service",
      "description": "Personal Shopping As A Service services from independent providers.",
      "terms": [
        "personal shopping as a service",
        "personal shopping as a service"
      ]
    },
    {
      "id": "travel-planning",
      "title": "Travel Planning",
      "image": "https://picsum.photos/seed/simatu-lifestyle-personal-assistance-travel-planning/900/900",
      "alt": "Travel Planning",
      "description": "Travel Planning services from independent providers.",
      "terms": [
        "travel planning",
        "travel planning"
      ]
    },
    {
      "id": "household-support",
      "title": "Household Support",
      "image": "https://picsum.photos/seed/simatu-lifestyle-personal-assistance-household-support/900/900",
      "alt": "Household Support",
      "description": "Household Support services from independent providers.",
      "terms": [
        "household support",
        "household support"
      ]
    },
    {
      "id": "non-clinical-personal-assistance",
      "title": "Non Clinical Personal Assistance",
      "image": "https://picsum.photos/seed/simatu-lifestyle-personal-assistance-non-clinical-personal-assistance/900/900",
      "alt": "Non Clinical Personal Assistance",
      "description": "Non Clinical Personal Assistance services from independent providers.",
      "terms": [
        "non clinical personal assistance",
        "non clinical personal assistance"
      ]
    }
  ]
};

export const getSubcategories = (marketId: string): DiscoverySubcategory[] =>
  DISCOVERY_SUBCATEGORIES[marketId] || [];
