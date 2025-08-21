const swaggerJSDoc = require('swagger-jsdoc');

const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'Hospital Authentication API',
    version: '1.0.0',
    description: 'Authentication microservice for Hospital Management System',
    contact: {
      name: 'Hospital IT Team',
      email: 'admin@hospital.com'
    }
  },
  servers: [
    {
      url: 'http://localhost:3000',
      description: 'Development server'
    },
    {
      url: 'https://api.hospital.com',
      description: 'Production server'
    }
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: {
            type: 'integer',
            description: 'User ID'
          },
          username: {
            type: 'string',
            description: 'Username'
          },
          email: {
            type: 'string',
            format: 'email',
            description: 'User email'
          },
          role: {
            type: 'string',
            enum: ['admin', 'doctor', 'nurse', 'patient'],
            description: 'User role'
          },
          created_at: {
            type: 'string',
            format: 'date-time',
            description: 'Account creation timestamp'
          },
          is_active: {
            type: 'boolean',
            description: 'Account active status'
          }
        }
      },
      RegisterRequest: {
        type: 'object',
        required: ['username', 'email', 'password'],
        properties: {
          username: {
            type: 'string',
            description: 'Unique username',
            example: 'doctor1'
          },
          email: {
            type: 'string',
            format: 'email',
            description: 'User email',
            example: 'doctor1@hospital.com'
          },
          password: {
            type: 'string',
            minLength: 6,
            description: 'Password (minimum 6 characters)',
            example: 'securepass123'
          },
          role: {
            type: 'string',
            enum: ['admin', 'doctor', 'nurse', 'patient'],
            default: 'patient',
            description: 'User role'
          }
        }
      },
      LoginRequest: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username: {
            type: 'string',
            description: 'Username',
            example: 'doctor1'
          },
          password: {
            type: 'string',
            description: 'Password',
            example: 'securepass123'
          }
        }
      },
      LoginResponse: {
        type: 'object',
        properties: {
          token: {
            type: 'string',
            description: 'JWT access token'
          },
          user: {
            $ref: '#/components/schemas/User'
          }
        }
      },
      ChangePasswordRequest: {
        type: 'object',
        required: ['currentPassword', 'newPassword'],
        properties: {
          currentPassword: {
            type: 'string',
            description: 'Current password'
          },
          newPassword: {
            type: 'string',
            minLength: 6,
            description: 'New password (minimum 6 characters)'
          }
        }
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'string',
            description: 'Error message'
          }
        }
      },
      SuccessResponse: {
        type: 'object',
        properties: {
          message: {
            type: 'string',
            description: 'Success message'
          }
        }
      }
    }
  }
};

const options = {
  definition: swaggerDefinition,
  apis: ['./routes/*.js', './app.js'], // Path to the API files
};

const swaggerSpec = swaggerJSDoc(options);

module.exports = swaggerSpec;
