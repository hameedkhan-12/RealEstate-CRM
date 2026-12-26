// Stable universal identifiers for every entity this app deploys.
//
// Generated ONCE (UUID v4). NEVER regenerate or edit an ID after it has been
// deployed: Twenty matches metadata by these IDs, so a new ID creates a new
// entity and orphans (or deletes) the old one together with its data.
// To add an entity, append a new key with a freshly generated UUID v4.

// Workspace-specific IDs (the Custom application and its role) are NOT here:
// see src/constants/workspace.ts.

export const PROJECT = {
  object: '0982d115-0171-4cd3-9d89-3ee16c7a8408',
  fields: {
    city: '9993754d-5b4d-41fc-a381-5aacb8e393fc',
    locality: '6067fde5-d830-41f7-b2c2-39123df6bf67',
    address: '61c2a337-6b5c-4265-af50-c10a7c791cb1',
    status: 'd4199933-2b8f-4e72-b937-8a341d3eb181',
    launchDate: '7d2155f7-4279-492b-8adc-e6113d03885b',
    handoverDate: 'e5896a54-14f7-40ce-b2fd-bd6a1bc5e4a7',
    startingPrice: 'ddeae1a7-0a81-4ead-bda1-36d195c5c916',
    description: '44f88e89-3a89-4f1b-aafc-4909eeab2b10',
    towers: '9761a887-2510-43ad-af45-06ddb310583a',
    units: 'd0326af7-f1d4-4c82-a18b-58da6a94afdb',
    interestedOpportunities: '2091b459-cf73-4568-a800-0c8122d6978d',
    siteVisits: 'c826de64-6a35-4b74-a049-3e8689f3315a'
  }
} as const;

export const TOWER = {
  object: 'c96fadcd-b392-43cd-874e-edf81e732c48',
  fields: {
    floors: 'c8952588-79a8-41d1-b785-cdbd9529cdca',
    handoverDate: 'bdab6141-8b2d-4e77-8772-1786da719b9a',
    status: 'db30ef8c-caf2-4658-a2d6-53d0c6ca6ce6',
    project: '2f4034ff-ce08-4e55-b69e-3cf9b56ea987',
    units: 'dcfc02fc-d816-44e0-8468-d29890df43d5'
  }
} as const;

export const UNIT = {
  object: '3723d67f-a8e1-4b31-afcc-d4966515dbba',
  fields: {
    unitType: 'b3271ab3-f660-430e-b3ce-4621ecf19319',
    floor: '93b8dde1-a2c7-4a0c-8c9a-3627966990e3',
    bedrooms: '74d0af0e-f458-4971-87ff-eb691eec6f8d',
    areaSqft: 'bd785e89-4aa8-4737-8e07-a3b5b9a57147',
    price: 'dde6184e-37c7-4cd7-8cb5-4ddae335e5d7',
    status: '0b9e8e14-6c40-4be4-80d8-e77658150621',
    facing: '5b2bef1b-4e84-4b9b-bf47-0d2b3cedc7e5',
    holdExpiresAt: 'e96c02a8-3647-4d64-841c-ea9190708557',
    project: '227663d3-d1d1-4b4a-b049-1c2f3e8dba19',
    tower: '2ce6a801-b54f-48e2-9d95-c02b8ce3a53d',
    bookings: 'a93d781c-677a-48ad-add0-685a5db2725a'
  }
} as const;

export const SITE_VISIT = {
  object: '969e1ebe-3491-43b3-8dd7-fa370042cc5d',
  fields: {
    scheduledAt: '95b9b9e8-7106-42a4-b5d8-64c701ba06db',
    status: 'a1b67a0a-f8a5-4426-a3fd-d9340d5a845c',
    outcome: '8a2f13e7-1b8d-41ea-958c-84899d7a2685',
    notes: 'a28896b5-ea58-4c1a-9de2-fc45014db433',
    opportunity: '767ef926-9af7-4875-be58-f8b76e2a27d9',
    person: 'fa08ef79-3f16-47c9-90ff-4223a7fdefc8',
    project: 'bf2cfaad-5e4a-41fc-8580-2ebbbf5f6e2f',
    assignedAgent: 'b7ea9b7f-5f9a-4773-b341-ed05aa5dd122'
  }
} as const;

export const BOOKING = {
  object: 'e9678981-cc84-480a-8b31-75b8411f0a6f',
  fields: {
    bookingDate: '82522216-4340-4d8c-a82c-27cd9767f1d3',
    status: '96aa3b82-5842-46bb-a9d2-6ac014041685',
    tokenAmount: '77d5f1d7-6bfc-4833-8b2d-af99294e4b7a',
    totalPrice: 'fec3dbf1-0fe4-46c0-a1fc-364065c3677d',
    unit: '39c30d34-4458-48a6-bc00-a5101386db47',
    opportunity: '23bf6b89-a4f0-4b73-b7c9-24d347aa2cb7',
    person: 'ada09a5f-bdc5-440c-a27b-75b2fc6d0c46'
  }
} as const;

export const OPPORTUNITY_FIELDS = {
  pipelineStage: '0fdcf91c-887d-4f3b-ae40-bfed70d2d3ad',
  leadSource: '3f33ca03-334c-40f0-84ba-61f9b10116b9',
  campaign: '4e13e57e-31cc-4240-9767-11d8030a64b8',
  metaLeadId: '4262aec5-2445-418c-b1bb-6c6ae2fd7331',
  budget: '7701eaa6-fb9a-4dad-97c2-81ca97afff68',
  interestedUnitType: '948ea916-f975-4f42-b627-85995cdc18a8',
  interestedProject: '1b21be51-0c5b-448c-a3d1-f6726e0197d0',
  temperature: 'fcaa1c2c-19bc-434e-aab7-b33351e170c9',
  nextFollowUpAt: 'fb256c61-d2a4-4eaf-bd19-124a483323c6',
  lastContactedAt: '632245d1-b8be-43c7-bd11-96578dc9b50c',
  lostReason: '28ce3f98-92d6-4a60-a498-a2b5d13325ef',
  siteVisits: '99a2577a-d283-4de5-95ee-23072b08d844',
  bookings: 'cb090384-1973-422b-a76d-9e764d08e5cc'
} as const;

export const PERSON_FIELDS = {
  whatsappOptIn: '0ae92305-6ded-4fcd-9044-1fbd963e893b',
  optInSource: '1b8f58e6-1d8f-4db8-b3eb-aa0ed38784f2',
  siteVisits: 'cc172793-0a2f-47c8-9eeb-ee66a63fdb5b',
  bookings: '3b453d75-32f6-4958-ac4e-822624321463'
} as const;

export const WORKSPACE_MEMBER_FIELDS = {
  assignedSiteVisits: '03080b91-0e9a-4015-9532-350c885bad10'
} as const;

export const VIEWS = {
  pipelineBoard: {
    view: '55b7bc8d-2066-4497-9440-47577c2395b5',
    fields: {
      name: '26c10c8a-a6b1-4299-9847-a8d52a755758',
      pipelineStage: '2be45337-1f7d-4634-8d91-afd405199c75',
      budget: 'b141cb19-423f-4bb9-a947-085c06aaecbf',
      interestedProject: 'b7973ab8-dbcf-4934-b6ef-3e4c09efe02f',
      leadSource: 'cb08b936-9558-46c3-97ba-e170c6a15d8b',
      temperature: 'd047f395-c28e-4632-9670-85796516fbcd',
      nextFollowUpAt: '759b2a8f-a105-4e54-80b1-a9cbf0b7c6f1'
    }
  },
  followUpsDue: {
    view: '623d759d-392c-49ff-bb43-dbd1471a9af6',
    fields: {
      name: '358829c3-0732-4753-b133-12cf1150a154',
      pipelineStage: '803afde9-8741-42a7-a138-bcdfbeac91c7',
      nextFollowUpAt: '1e368dd7-7043-4fa1-90b9-8ba004942c2e',
      temperature: '6e62565e-8803-4433-9114-52553a756106',
      budget: '9eb05b10-50ec-4fab-9118-d45eb9735573',
      interestedProject: 'a3f9617c-af2a-482c-8434-6c08dfcdd899',
      leadSource: '7b40f0a5-9f20-4b15-a987-4f2213e75500',
      lastContactedAt: '01139252-b51a-464f-8323-d40de60de642'
    },
    filters: {
      nextFollowUpInPast: '74482efc-a805-44b1-8676-084a38ee2340',
      nextFollowUpToday: 'a207b376-67ee-4f44-b0bb-edc231184dbe',
      stageNotClosed: '54f2edad-75ea-4311-9ca2-0d08801535a4'
    },
    filterGroups: {
      root: '925422ba-41ed-4105-bc11-b26b43499cab',
      dueDate: '5df4f263-4ba1-4456-9f3f-98f61cb5c0fc'
    },
    sorts: {
      nextFollowUpAt: 'e3b05518-27bf-4212-8d92-a0d23947d115'
    }
  },
  hotLeads: {
    view: '6cd4eccc-2ff6-413b-89c2-a216c7c7d222',
    fields: {
      name: '7c0158ca-61c8-464e-8cb8-7593d4f7f677',
      temperature: '885710eb-7379-404b-995e-0afcb9ac1ed0',
      pipelineStage: '44888aed-0ea5-47e1-957a-28c9d44e5b17',
      nextFollowUpAt: '12af8cb6-6104-4db5-8cbe-c9782756d3c1',
      budget: '61fd5448-96d8-4704-aa50-0d54095007b8',
      interestedProject: '7879b33b-e470-422f-8d53-3cb302b44bfe',
      leadSource: '2b2b0ffc-6509-467e-a8d6-11b38a6cef5b'
    },
    filters: {
      temperatureHot: '23eed905-98bc-4b3c-8ad3-6e99174d65cb',
      stageNotLost: 'eb86e20e-4ec8-4c56-822a-fac4fd4ec557'
    },
    sorts: {
      nextFollowUpAt: '25b1efb2-578c-4606-a4f8-d06a9799c5af'
    }
  },
  lostLeads: {
    view: 'e06e7c09-1df8-4861-9764-fc853abda2f5',
    fields: {
      name: 'abd0a6ca-57ec-4077-8dc6-4b327231041d',
      lostReason: '93bd075d-ffff-4090-9eb5-a2d6bbb3a5c5',
      leadSource: 'e277775e-02fe-40e4-b4fe-3f5142eb6e52',
      budget: '3b953cae-f72f-4852-889a-6472d701c57c',
      interestedProject: '23234100-9d90-489d-a0a1-237ab55104ff',
      lastContactedAt: '6f0bbd37-620c-47f1-8c1e-8271cc78206e'
    },
    filters: {
      stageLost: 'f5210dec-a5f2-4bfd-b3b0-3e3d0da1fd94'
    }
  },
  availableUnits: {
    view: 'e073a4d2-f785-4e23-b53a-4b76c82cd400',
    fields: {
      name: 'ceb9c01c-f6be-4df8-a340-dd321372ec24',
      project: '9de81751-de83-414c-8de3-1e838bef8521',
      tower: 'bfa68dc8-b624-40ff-9832-628f4b22a14f',
      unitType: 'ce186a0f-cc34-4a6f-a501-59c564ca5845',
      floor: '0c3a49f6-d5b1-4321-92e3-dbf1e513546d',
      bedrooms: 'd40ae3e8-b0fd-4010-9666-a05312007402',
      areaSqft: '8382f297-7a3c-41cd-90db-f8123cbee092',
      price: 'b9a3c242-3de5-4a92-96a7-7a42acfd6a06'
    },
    filters: {
      statusAvailable: '3329669d-44c2-4b0d-867d-0c180f28c4df'
    },
    sorts: {
      price: '1b25be84-edd3-420b-9525-b74c5a88ed3f'
    }
  },
  inventoryBoard: {
    view: 'b86ef711-d9aa-4140-aad8-ada43ec67899',
    fields: {
      name: '088d8078-e5c8-478b-bec6-ef49a5335330',
      status: '4c25b2dc-3912-46ff-93ca-5ef57e3d447c',
      project: '6917e7a7-3148-4b05-8cc1-6ab962502236',
      tower: 'a50092a0-0190-4b19-a0b9-94da500ff804',
      unitType: '62e42e96-1ee1-4f33-b7c5-485166f5a995',
      price: '90860e51-1f24-4d99-a61b-54e8e5f38bf0'
    }
  },
  upcomingVisits: {
    view: 'e731e9bc-4090-49c1-a34b-5ad1aca6c859',
    fields: {
      name: '4e75fb23-22cd-4293-ab4f-d6b8bff905fb',
      scheduledAt: '66ab3250-9a2e-4d14-8a10-60c5f1b87e7f',
      person: '132c8247-4f23-4102-9f8b-1c8df4051156',
      opportunity: '1df41b9a-fb1c-4d80-a0d2-31b6dc7bdec1',
      project: '22058340-8d09-40e4-928b-c5d7a1f5e69f',
      status: 'b4584ebc-23c6-4f6f-8e2f-eaaa0b4df4a3',
      assignedAgent: 'd18a101a-d41b-4ee0-b366-80e633ec7550'
    },
    filters: {
      statusScheduled: '5dd88676-2ace-4b3d-900a-a7dba50b2569'
    },
    sorts: {
      scheduledAt: '95961ff1-520b-4c13-a7b3-262153b5231a'
    }
  },
  visitCalendar: {
    view: 'b6ff3dfd-8452-48fb-9b9b-cb02ece5c614',
    fields: {
      name: '8b2b2764-94df-4df3-ba07-1264b08ea2fa',
      scheduledAt: '78663c88-0c14-4671-b6e3-484badcefc7c',
      person: '6bd58609-d9c0-4817-9831-33588ec1301f',
      project: 'aa9155d4-2a76-423c-abe9-605f85f0b6e9',
      status: '0dadfb35-2df4-4446-9a0c-e7afc9617066'
    }
  },
  activeBookings: {
    view: '728d7cda-52f6-4b27-8588-fa6dcad90d00',
    fields: {
      name: 'd6542bf9-bfd6-4af7-ab85-588897eae35b',
      unit: '2589c474-0eb8-498f-9a1c-e21e79d765f9',
      person: '8391e11c-cfb6-4db9-9015-23c3c9c99b63',
      opportunity: '7af7b73b-d039-4bf9-b047-580aa916aaa6',
      status: 'd2fe9196-5d4c-4451-a585-74d734dd981c',
      bookingDate: '0ca6f421-b022-41fe-b683-875a7238704c',
      tokenAmount: '41de68c0-2b12-40a9-bc83-307953ef110a',
      totalPrice: 'c3a938ec-2204-4074-8c91-1988fb9ef8b0'
    },
    filters: {
      statusNotCancelled: 'f69bb048-5416-4829-bee4-8372478cc530'
    }
  },
  allProjects: {
    view: 'a60e8079-9f37-4772-92c2-8c85ed7e7798',
    fields: {
      name: '2e83ab1f-d330-434e-9354-9456df706dfd',
      status: 'dbd9366a-b252-4e62-935c-b2731950812a',
      city: 'e79a1e0d-f9f8-4a87-9cc2-ab7ce73576af',
      launchDate: '7c75dd95-4f78-427b-9a47-572ef1607167',
      handoverDate: 'd1afa724-be23-409b-9adb-2d906bb0432f',
      startingPrice: '7bed3e0b-4e85-4110-8d93-d00d6d2205a1'
    }
  }
} as const;

export const NAVIGATION = {
  salesFolder: '790b6a3b-3f52-4c40-bd17-b3b41bace77f',
  pipelineBoard: '876e6bad-3a08-497e-8596-f2c2afca8701',
  followUpsDue: '21025937-425b-4573-b5ea-ef9ea272075b',
  hotLeads: '0c90a68d-6704-4790-bd18-6c17fd9728f0',
  people: 'b98048d9-fd4f-461c-8c87-2fb436892d90',
  inventoryFolder: '6a05ed41-7a5e-4263-82c9-e80fc139a449',
  projects: 'd01d001b-91e0-4812-a6ed-7053dfc85adf',
  towers: '5d9d2408-0df5-4519-a5ed-050af69b5221',
  units: '8ccfd252-ba57-4935-aea5-a0f129ba59bd',
  availableUnits: '382138a4-085e-4147-9cf8-5238b72f46e6',
  activityFolder: 'c6f83cc5-1772-454d-9122-fa04b93a8677',
  siteVisits: '33619fdf-a958-4e02-9ff0-730756ac9ac5',
  visitCalendar: 'eee95988-95d1-42d3-890b-29f2143f7129',
  bookings: 'b6d38f61-7a37-4914-8248-9ef9fd222893',
  tasks: 'f168aa9c-b41b-44c1-9788-66b15dde23e4'
} as const;

export const ROLES = {
  salesAgent: {
    role: '039bb981-1da0-4cdf-a561-cbfe9ce2a610',
    opportunityRowRule: '62b43c98-731a-426a-a905-fea3774c9167',
    opportunityRowPredicate: '2c1e12da-01bf-4b9e-b751-2ff60cb4e18a',
    siteVisitRowRule: '74105d02-cb45-43be-a97b-62c37b77f367',
    siteVisitRowPredicate: 'cdbb2f84-16f0-467c-9d3b-39015ca9c9de'
  },
  salesManager: {
    role: '0420e2c9-ff2d-4041-971a-78a201bfbae2'
  },
  inventoryManager: {
    role: '9aef4476-cb97-4867-b58a-192d19a01ee0'
  },
  bffService: {
    role: '095c08f7-ca81-4743-8f1f-52d91428b9f1'
  }
} as const;

// Kanban columns, one per select option (keyed by option value). Appended
// after the first deploy: Twenty does not create view groups for manifest views.
export const VIEW_GROUPS = {
  pipelineBoard: {
    NEW_LEAD: '8e27287b-ff5f-43d6-9dd1-fc718c23e32c',
    CONTACTED: 'b32acaf7-5ffb-46e5-a354-f526c7f16385',
    QUALIFIED: 'bb925f18-2694-4ca3-b5fd-7fd76dcb0fdb',
    SITE_VISIT_SCHEDULED: 'de90039d-a8b8-40b8-9f12-35cf9fe6d0f2',
    SITE_VISIT_DONE: 'c77d11ec-89b0-403c-b717-5277bc57a5ed',
    NEGOTIATION: '50fbc166-192a-41d5-a7d6-693e4ee8b238',
    BOOKED: 'b45fcbe1-1692-419b-b937-2b1059ecaafd',
    LOST: '6b45402e-eeeb-4b07-b332-8b01b837c85d'
  },
  inventoryBoard: {
    AVAILABLE: '4f6f6be9-13d0-4ed6-8192-495918277d64',
    HELD: 'aa232181-7581-4dd8-b77d-45c5c59fdc58',
    BOOKED: '6e453b54-e75b-443f-acff-18ab130b4394',
    SOLD: 'cd11532a-f22d-4389-ac2d-e4ce7898690b',
    BLOCKED: '331b5dfd-962b-475b-9972-8f7cd0544b10'
  }
} as const;
