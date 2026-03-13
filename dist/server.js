import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import { searchServices } from "./tools/search-services.js";
import { getProvider } from "./tools/get-provider.js";
import { requestQuote } from "./tools/request-quote.js";
import { viewQuotes } from "./tools/view-quotes.js";
import { hireProvider } from "./tools/hire-provider.js";
import { getProjects } from "./tools/get-projects.js";
export function createServer() {
    const server = new Server({
        name: "mcp-thumbtack",
        version: "1.0.0",
    }, {
        capabilities: {
            tools: {},
        },
    });
    // List tools handler
    server.setRequestHandler(ListToolsRequestSchema, async () => {
        return {
            tools: [
                {
                    name: "thumbtack_search_services",
                    description: "Search for service providers on Thumbtack home services marketplace. Returns a list of matching professionals with ratings, reviews, and contact information.",
                    inputSchema: {
                        type: "object",
                        properties: {
                            service_type: {
                                type: "string",
                                description: 'Type of service to search for (e.g., "plumber", "house cleaner", "electrician", "photographer")',
                            },
                            location: {
                                type: "string",
                                description: "City and state or full address (e.g., 'San Francisco, CA')",
                            },
                            zip_code: {
                                type: "string",
                                description: "ZIP code for location-based search (e.g., '94102')",
                            },
                            date: {
                                type: "string",
                                description: "Preferred service date in YYYY-MM-DD format",
                            },
                            num_people: {
                                type: "number",
                                description: "Number of people (relevant for event services)",
                            },
                        },
                        required: ["service_type"],
                    },
                },
                {
                    name: "thumbtack_get_provider",
                    description: "Get detailed information about a specific Thumbtack service provider, including their profile, services offered, reviews, and contact information.",
                    inputSchema: {
                        type: "object",
                        properties: {
                            provider_id: {
                                type: "string",
                                description: "The Thumbtack provider ID (numeric ID from their profile URL)",
                            },
                            provider_url: {
                                type: "string",
                                description: "Full URL to the provider's Thumbtack profile page",
                            },
                        },
                    },
                },
                {
                    name: "thumbtack_request_quote",
                    description: "Request a quote from a specific Thumbtack service provider. Requires authentication - user must be logged in to Thumbtack.",
                    inputSchema: {
                        type: "object",
                        properties: {
                            provider_id: {
                                type: "string",
                                description: "The Thumbtack provider ID",
                            },
                            service_type: {
                                type: "string",
                                description: "Type of service you need",
                            },
                            description: {
                                type: "string",
                                description: "Detailed description of the project or service needed",
                            },
                            location: {
                                type: "string",
                                description: "Service location ZIP code or address",
                            },
                            contact_info: {
                                type: "object",
                                description: "Contact information for the request",
                                properties: {
                                    name: {
                                        type: "string",
                                        description: "Your name",
                                    },
                                    email: {
                                        type: "string",
                                        description: "Your email address",
                                    },
                                    phone: {
                                        type: "string",
                                        description: "Your phone number",
                                    },
                                },
                            },
                        },
                        required: ["provider_id", "service_type", "description", "location", "contact_info"],
                    },
                },
                {
                    name: "thumbtack_view_quotes",
                    description: "View quotes received from Thumbtack service providers in your inbox. Requires authentication.",
                    inputSchema: {
                        type: "object",
                        properties: {
                            status: {
                                type: "string",
                                enum: ["pending", "active", "completed", "archived", "all"],
                                description: "Filter quotes by status (default: all)",
                            },
                        },
                    },
                },
                {
                    name: "thumbtack_hire_provider",
                    description: "Hire a service provider from a received quote. This action creates a project and commits to working with the provider. Requires authentication.",
                    inputSchema: {
                        type: "object",
                        properties: {
                            quote_id: {
                                type: "string",
                                description: "The ID of the quote to accept",
                            },
                            provider_id: {
                                type: "string",
                                description: "The Thumbtack provider ID",
                            },
                        },
                        required: ["quote_id", "provider_id"],
                    },
                },
                {
                    name: "thumbtack_get_projects",
                    description: "Get current and past projects from your Thumbtack account, including project status, provider information, and completion details. Requires authentication.",
                    inputSchema: {
                        type: "object",
                        properties: {
                            status: {
                                type: "string",
                                enum: ["active", "completed", "all"],
                                description: "Filter projects by status (default: all)",
                            },
                        },
                    },
                },
            ],
        };
    });
    // Call tool handler
    server.setRequestHandler(CallToolRequestSchema, async (request) => {
        const { name, arguments: args } = request.params;
        try {
            switch (name) {
                case "thumbtack_search_services": {
                    const params = args;
                    if (!params.service_type) {
                        return {
                            content: [{ type: "text", text: "Error: service_type parameter is required" }],
                            isError: true,
                        };
                    }
                    const result = await searchServices(params);
                    return {
                        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
                    };
                }
                case "thumbtack_get_provider": {
                    const params = args;
                    if (!params.provider_id && !params.provider_url) {
                        return {
                            content: [
                                {
                                    type: "text",
                                    text: "Error: Either provider_id or provider_url must be provided",
                                },
                            ],
                            isError: true,
                        };
                    }
                    const result = await getProvider(params);
                    return {
                        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
                    };
                }
                case "thumbtack_request_quote": {
                    const params = args;
                    if (!params.provider_id || !params.service_type || !params.description || !params.location) {
                        return {
                            content: [
                                {
                                    type: "text",
                                    text: "Error: provider_id, service_type, description, and location are required",
                                },
                            ],
                            isError: true,
                        };
                    }
                    const result = await requestQuote(params);
                    return {
                        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
                    };
                }
                case "thumbtack_view_quotes": {
                    const params = (args || {});
                    const result = await viewQuotes(params);
                    return {
                        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
                    };
                }
                case "thumbtack_hire_provider": {
                    const params = args;
                    if (!params.quote_id || !params.provider_id) {
                        return {
                            content: [
                                {
                                    type: "text",
                                    text: "Error: quote_id and provider_id are required",
                                },
                            ],
                            isError: true,
                        };
                    }
                    const result = await hireProvider(params);
                    return {
                        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
                    };
                }
                case "thumbtack_get_projects": {
                    const params = (args || {});
                    const result = await getProjects(params);
                    return {
                        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
                    };
                }
                default:
                    return {
                        content: [{ type: "text", text: `Error: Unknown tool: ${name}` }],
                        isError: true,
                    };
            }
        }
        catch (error) {
            const err = error;
            return {
                content: [
                    {
                        type: "text",
                        text: `Error: ${err.message || "An unexpected error occurred"}`,
                    },
                ],
                isError: true,
            };
        }
    });
    return server;
}
export async function startServer() {
    const server = createServer();
    const transport = new StdioServerTransport();
    await server.connect(transport);
    process.stderr.write("Thumbtack MCP server started\n");
}
