const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, authorize } = require('../middleware/auth');
const fileUploadService = require('../services/fileUploadService');
const { logActivity } = require('../services/auditService');
const { db } = require('../config/database');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// All upload routes require authentication
router.use(authenticateToken);

// Upload single file
router.post('/single', [
  body('purpose').isIn(['documents', 'evidence', 'policies', 'certificates', 'images']).withMessage('Invalid upload purpose'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description too long')
], (req, res) => {
  const uploadMiddleware = fileUploadService.getSingleUploadMiddleware('file');
  
  uploadMiddleware(req, res, async (err) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errors.array()
        });
      }

      if (err) {
        return res.status(400).json({
          success: false,
          error: 'File upload failed',
          details: err.message
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No file provided'
        });
      }

      // Process uploaded file
      const processedFiles = fileUploadService.processUploadedFiles([req.file]);
      const fileData = processedFiles[0];

      // Create file record in database
      const fileRecord = {
        id: fileData.id,
        userId: req.user.userId,
        originalName: fileData.originalName,
        filename: fileData.filename,
        path: fileData.path,
        size: fileData.size,
        mimetype: fileData.mimetype,
        purpose: req.body.purpose,
        description: req.body.description || '',
        uploadedAt: fileData.uploadedAt,
        status: 'active'
      };

      // Save to database
      const dbData = db.getDatabase();
      if (!dbData.files) {
        dbData.files = [];
      }
      dbData.files.push(fileRecord);
      db.saveDatabase(dbData);

      // Log file upload
      await logActivity({
        userId: req.user.userId,
        action: 'file_uploaded',
        details: {
          fileId: fileData.id,
          originalName: fileData.originalName,
          size: fileData.size,
          purpose: req.body.purpose
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        success: true,
        message: 'File uploaded successfully',
        file: {
          id: fileData.id,
          originalName: fileData.originalName,
          size: fileData.size,
          mimetype: fileData.mimetype,
          purpose: req.body.purpose,
          uploadedAt: fileData.uploadedAt,
          url: fileData.url
        }
      });

    } catch (error) {
      console.error('File upload error:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error during file upload'
      });
    }
  });
});

// Upload multiple files
router.post('/multiple', [
  body('purpose').isIn(['documents', 'evidence', 'policies', 'certificates', 'images']).withMessage('Invalid upload purpose'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description too long')
], (req, res) => {
  const uploadMiddleware = fileUploadService.getMultipleUploadMiddleware('files', 5);
  
  uploadMiddleware(req, res, async (err) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errors.array()
        });
      }

      if (err) {
        return res.status(400).json({
          success: false,
          error: 'File upload failed',
          details: err.message
        });
      }

      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No files provided'
        });
      }

      // Process uploaded files
      const processedFiles = fileUploadService.processUploadedFiles(req.files);
      const fileRecords = processedFiles.map(fileData => ({
        id: fileData.id,
        userId: req.user.userId,
        originalName: fileData.originalName,
        filename: fileData.filename,
        path: fileData.path,
        size: fileData.size,
        mimetype: fileData.mimetype,
        purpose: req.body.purpose,
        description: req.body.description || '',
        uploadedAt: fileData.uploadedAt,
        status: 'active'
      }));

      // Save to database
      const dbData = db.getDatabase();
      if (!dbData.files) {
        dbData.files = [];
      }
      dbData.files.push(...fileRecords);
      db.saveDatabase(dbData);

      // Log file uploads
      await logActivity({
        userId: req.user.userId,
        action: 'multiple_files_uploaded',
        details: {
          fileCount: processedFiles.length,
          files: processedFiles.map(f => ({
            id: f.id,
            originalName: f.originalName,
            size: f.size
          })),
          purpose: req.body.purpose
        },
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        success: true,
        message: `${processedFiles.length} files uploaded successfully`,
        files: processedFiles.map(fileData => ({
          id: fileData.id,
          originalName: fileData.originalName,
          size: fileData.size,
          mimetype: fileData.mimetype,
          purpose: req.body.purpose,
          uploadedAt: fileData.uploadedAt,
          url: fileData.url
        }))
      });

    } catch (error) {
      console.error('Multiple file upload error:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error during file upload'
      });
    }
  });
});

// Get user's files
router.get('/files', async (req, res) => {
  try {
    const { purpose, page = 1, limit = 20 } = req.query;
    const userId = req.user.userId;

    const dbData = db.getDatabase();
    let files = (dbData.files || []).filter(file => file.userId === userId);

    // Filter by purpose if specified
    if (purpose) {
      files = files.filter(file => file.purpose === purpose);
    }

    // Sort by upload date (newest first)
    files.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedFiles = files.slice(startIndex, endIndex);

    res.json({
      success: true,
      files: paginatedFiles,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: files.length,
        pages: Math.ceil(files.length / limit)
      }
    });

  } catch (error) {
    console.error('Get files error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve files'
    });
  }
});

// Get file by ID
router.get('/files/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const dbData = db.getDatabase();
    const file = (dbData.files || []).find(f => f.id === id && f.userId === userId);

    if (!file) {
      return res.status(404).json({
        success: false,
        error: 'File not found'
      });
    }

    res.json({
      success: true,
      file
    });

  } catch (error) {
    console.error('Get file error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve file'
    });
  }
});

// Download file
router.get('/download/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const dbData = db.getDatabase();
    const file = (dbData.files || []).find(f => f.id === id && f.userId === userId);

    if (!file) {
      return res.status(404).json({
        success: false,
        error: 'File not found'
      });
    }

    // Check if file exists on disk
    if (!fs.existsSync(file.path)) {
      return res.status(404).json({
        success: false,
        error: 'File not found on disk'
      });
    }

    // Log file download
    await logActivity({
      userId: req.user.userId,
      action: 'file_downloaded',
      details: {
        fileId: file.id,
        originalName: file.originalName
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    // Set appropriate headers
    res.setHeader('Content-Disposition', `attachment; filename="${file.originalName}"`);
    res.setHeader('Content-Type', file.mimetype);
    res.setHeader('Content-Length', file.size);

    // Stream file
    const fileStream = fs.createReadStream(file.path);
    fileStream.pipe(res);

  } catch (error) {
    console.error('File download error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to download file'
    });
  }
});

// Delete file
router.delete('/files/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const dbData = db.getDatabase();
    const fileIndex = (dbData.files || []).findIndex(f => f.id === id && f.userId === userId);

    if (fileIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'File not found'
      });
    }

    const file = dbData.files[fileIndex];

    // Delete file from disk
    const deleteResult = fileUploadService.deleteFile(file.path);
    if (!deleteResult.success) {
      console.error('File deletion failed:', deleteResult.error);
    }

    // Remove from database
    dbData.files.splice(fileIndex, 1);
    db.saveDatabase(dbData);

    // Log file deletion
    await logActivity({
      userId: req.user.userId,
      action: 'file_deleted',
      details: {
        fileId: file.id,
        originalName: file.originalName
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'File deleted successfully'
    });

  } catch (error) {
    console.error('File deletion error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete file'
    });
  }
});

// Update file metadata
router.put('/files/:id', [
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description too long'),
  body('purpose').optional().isIn(['documents', 'evidence', 'policies', 'certificates', 'images']).withMessage('Invalid purpose')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { id } = req.params;
    const userId = req.user.userId;
    const updates = req.body;

    const dbData = db.getDatabase();
    const file = (dbData.files || []).find(f => f.id === id && f.userId === userId);

    if (!file) {
      return res.status(404).json({
        success: false,
        error: 'File not found'
      });
    }

    // Update file metadata
    Object.assign(file, updates, { updatedAt: new Date().toISOString() });
    db.saveDatabase(dbData);

    // Log file update
    await logActivity({
      userId: req.user.userId,
      action: 'file_updated',
      details: {
        fileId: file.id,
        originalName: file.originalName,
        updates: Object.keys(updates)
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      message: 'File updated successfully',
      file
    });

  } catch (error) {
    console.error('File update error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update file'
    });
  }
});

// Admin: Get all files (admin only)
router.get('/admin/files', authorize(['admin']), async (req, res) => {
  try {
    const { userId, purpose, page = 1, limit = 50 } = req.query;

    const dbData = db.getDatabase();
    let files = dbData.files || [];

    // Filter by user if specified
    if (userId) {
      files = files.filter(file => file.userId === userId);
    }

    // Filter by purpose if specified
    if (purpose) {
      files = files.filter(file => file.purpose === purpose);
    }

    // Sort by upload date (newest first)
    files.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedFiles = files.slice(startIndex, endIndex);

    res.json({
      success: true,
      files: paginatedFiles,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: files.length,
        pages: Math.ceil(files.length / limit)
      }
    });

  } catch (error) {
    console.error('Admin get files error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve files'
    });
  }
});

// Admin: Cleanup old files (admin only)
router.post('/admin/cleanup', authorize(['admin']), async (req, res) => {
  try {
    const { daysOld = 30 } = req.body;

    const result = fileUploadService.cleanupOldFiles(daysOld);

    // Log cleanup action
    await logActivity({
      userId: req.user.userId,
      action: 'file_cleanup',
      details: {
        daysOld,
        deletedCount: result.deletedCount
      },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: result.success,
      message: result.message,
      deletedCount: result.deletedCount
    });

  } catch (error) {
    console.error('File cleanup error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to cleanup files'
    });
  }
});

module.exports = router;
